const assert = require('assert');
const path = require('path');
const zlib = require('zlib');
const { promisify } = require('util');
const fs = require('fs').promises;

const FileRotator = require('../lib/fileRotator');
const PeriodTrigger = require('../lib/periodTrigger');
const ThresholdTrigger = require('../lib/thresholdTrigger');
const WriteQueue = require('../lib/writeQueue');
const { Rotate, NewFile, BytesWritten } = require('../lib/customEvents');

const gunzip = promisify(zlib.gunzip);

async function exists(filePath) {
    try {
        await fs.stat(filePath);
        return true;
    } catch (err) {
        if (err.code === 'ENOENT') {
            return false;
        }
        throw err;
    }
}

describe('FileRotator', function () {
    const logDir = 'logs/rotator';

    beforeAll(async function () {
        await fs.rm(logDir, { recursive: true, force: true });
        await fs.mkdir(logDir, { recursive: true });
    });

    it('Rotates gzipped backups with %N naming and prunes to totalFiles', async function () {
        const rotator = new FileRotator({
            path: path.join(logDir, 'test_%N.log'),
            totalFiles: 2,
            gzip: true,
            startNewFile: true,
        });
        const newFiles = [];
        rotator.on(NewFile, (fileInfo) => newFiles.push(fileInfo));

        await rotator.initialise();
        // Initialising twice is a no-op
        await rotator.initialise();

        await rotator.getCurrentHandle().write('first\n');
        await rotator.rotate();
        await rotator.getCurrentHandle().write('second\n');
        await rotator.rotate();
        await rotator.getCurrentHandle().write('third\n');
        await rotator.rotate();
        await rotator.shutdown();

        assert.ok(newFiles.length >= 4);
        assert.strictEqual(await exists(path.join(logDir, 'test.log')), true);
        assert.strictEqual(await exists(path.join(logDir, 'test_0.log.gz')), true);
        assert.strictEqual(await exists(path.join(logDir, 'test_1.log.gz')), true);
        assert.strictEqual(await exists(path.join(logDir, 'test_2.log.gz')), false);

        const newestBackup = await gunzip(await fs.readFile(path.join(logDir, 'test_0.log.gz')));
        assert.strictEqual(newestBackup.toString(), 'third\n');
    });

    it('Names backups like bunyan when %N follows the extension', async function () {
        const rotator = new FileRotator({
            path: path.join(logDir, 'app.log.%N'),
            totalFiles: 2,
        });

        await rotator.initialise();
        await rotator.getCurrentHandle().write('first\n');
        await rotator.rotate();
        await rotator.getCurrentHandle().write('second\n');
        await rotator.rotate();
        await rotator.getCurrentHandle().write('third\n');
        await rotator.rotate();
        await rotator.getCurrentHandle().write('fourth\n');
        await rotator.shutdown();

        const files = (await fs.readdir(logDir)).filter((file) => file.startsWith('app.')).sort();
        assert.deepStrictEqual(files, ['app.log', 'app.log.0', 'app.log.1']);
        assert.strictEqual(await fs.readFile(path.join(logDir, 'app.log'), 'utf8'), 'fourth\n');
        assert.strictEqual(await fs.readFile(path.join(logDir, 'app.log.0'), 'utf8'), 'third\n');
        assert.strictEqual(await fs.readFile(path.join(logDir, 'app.log.1'), 'utf8'), 'second\n');
    });

    it('Keeps backups within totalFiles on startup', async function () {
        for (const file of ['restart.log', 'restart.log.0', 'restart.log.1', 'restart.log.2']) {
            await fs.writeFile(path.join(logDir, file), `${file}\n`);
        }
        const rotator = new FileRotator({
            path: path.join(logDir, 'restart.log.%N'),
            totalFiles: 2,
        });

        await rotator.initialise();
        await rotator.shutdown();

        const files = (await fs.readdir(logDir))
            .filter((file) => file.startsWith('restart.'))
            .sort();
        assert.deepStrictEqual(files, ['restart.log', 'restart.log.0', 'restart.log.1']);
    });

    it('Prunes backups over totalSize', async function () {
        const rotator = new FileRotator({
            path: path.join(logDir, 'size.log'),
            totalSize: '1b',
            startNewFile: true,
        });

        await rotator.initialise();
        await rotator.getCurrentHandle().write('some data longer than one byte\n');
        await rotator.rotate();
        await rotator.getCurrentHandle().write('even more data longer than one byte\n');
        await rotator.rotate();
        await rotator.shutdown();

        assert.strictEqual(await exists(path.join(logDir, 'size.log')), true);
        assert.strictEqual(await exists(path.join(logDir, 'size.0.log')), true);
        assert.strictEqual(await exists(path.join(logDir, 'size.1.log')), false);
    });

    it('Opens the existing file when startNewFile is not set', async function () {
        const filePath = path.join(logDir, 'existing.log');
        await fs.writeFile(filePath, 'already here\n');

        const rotator = new FileRotator({
            path: filePath,
        });
        await rotator.initialise();
        await rotator.shutdown();

        const contents = await fs.readFile(filePath, 'utf8');
        assert.strictEqual(contents, 'already here\n');
    });
});

describe('PeriodTrigger', function () {
    const fileInfo = { birthtimeMs: Date.now() };

    ['1h', '1d', '1w', '1m', '1y'].forEach(function (period) {
        it(`Schedules the first rotation in the future for period "${period}"`, function () {
            const trigger = new PeriodTrigger(period, false);
            trigger.newFile(fileInfo);
            assert.ok(trigger._rotateAt > Date.now());
            trigger.shutdown();
        });

        it(`Schedules rotation from the existing file for period "${period}"`, function () {
            const trigger = new PeriodTrigger(period, true);
            trigger.newFile(fileInfo);
            assert.ok(trigger._rotateAt > fileInfo.birthtimeMs);
            trigger.shutdown();
        });
    });

    it('Schedules millisecond periods from the existing file', function () {
        const trigger = new PeriodTrigger('500ms', true);
        trigger.newFile(fileInfo);
        assert.strictEqual(trigger._rotateAt, fileInfo.birthtimeMs + 500);
        trigger.shutdown();
    });

    it('Only rotates based on the existing file once', function () {
        const trigger = new PeriodTrigger('1d', true);
        trigger.newFile(fileInfo);
        const firstRotateAt = trigger._rotateAt;
        trigger.newFile({ birthtimeMs: 0 });
        assert.ok(trigger._rotateAt >= firstRotateAt);
        trigger.shutdown();
    });

    it('Rotates once per period when each rotation opens a new file', function () {
        vi.useFakeTimers({ now: Date.UTC(2026, 0, 1, 15, 30) });
        try {
            const trigger = new PeriodTrigger('1d', false);
            const rotations = [];
            trigger.on(Rotate, () => {
                rotations.push(new Date(Date.now()).toISOString());
                trigger.newFile({ birthtimeMs: Date.now() });
            });
            trigger.newFile(fileInfo);

            vi.advanceTimersByTime(3 * 24 * 60 * 60 * 1000);

            assert.deepStrictEqual(rotations, [
                '2026-01-02T00:00:00.000Z',
                '2026-01-03T00:00:00.000Z',
                '2026-01-04T00:00:00.000Z',
            ]);
            trigger.shutdown();
        } finally {
            vi.useRealTimers();
        }
    });

    it('Shuts down cleanly before any file is seen', function () {
        const trigger = new PeriodTrigger('1d', false);
        trigger.shutdown();
    });
});

describe('ThresholdTrigger', function () {
    it('Emits a rotate event when the threshold is crossed', function () {
        const trigger = new ThresholdTrigger('1k');
        let rotations = 0;
        trigger.on(Rotate, () => rotations++);

        trigger.newFile({ size: 0 });
        trigger.updateWritten(1000);
        assert.strictEqual(rotations, 0);
        trigger.updateWritten(1000);
        assert.strictEqual(rotations, 1);
        trigger.shutdown();
    });

    it('Emits a rotate event when the existing file is already over the threshold', function () {
        const trigger = new ThresholdTrigger('1k');
        let rotations = 0;
        trigger.on(Rotate, () => rotations++);

        trigger.newFile({ size: 1024 });
        assert.strictEqual(rotations, 0);
        trigger.newFile({ size: 1025 });
        assert.strictEqual(rotations, 1);
        trigger.shutdown();
    });
});

describe('WriteQueue', function () {
    it('Shuts down cleanly when never given a file handle', async function () {
        const queue = new WriteQueue();
        queue.push('data\n');
        await queue.shutdown();
    });

    it('Writes events queued before it had a file handle', async function () {
        const logDir = 'logs/queue';
        await fs.mkdir(logDir, { recursive: true });
        const handle = await fs.open(path.join(logDir, 'early.log'), 'w');
        const queue = new WriteQueue();
        queue.push('early\n');

        queue.setFileHandle(handle);
        await new Promise((resolve) => setImmediate(resolve));
        await queue._writing;

        assert.strictEqual(await fs.readFile(path.join(logDir, 'early.log'), 'utf8'), 'early\n');
        await handle.close();
    });

    it('Flushes pending events without closing the queue', async function () {
        const written = [];
        const queue = new WriteQueue();
        queue.setFileHandle({
            write: async (data) => {
                written.push(data);
                return { bytesWritten: data.length };
            },
        });

        queue.push('first\n');
        // Pushed while the first write is in flight, so it is not picked up by
        // that write and needs the flush loop to reach disk
        queue.push('second\n');
        await queue.flush();

        assert.strictEqual(written.join(''), 'first\nsecond\n');

        // Still writable afterwards
        queue.push('third\n');
        await queue.shutdown();
        assert.strictEqual(written.join(''), 'first\nsecond\nthird\n');
    });

    it('Flushing an empty or paused queue is a no-op', async function () {
        const queue = new WriteQueue();
        await queue.flush();

        // Never given a file handle, so the queue stays paused
        queue.push('data\n');
        await queue.flush();
        await queue.shutdown();
    });

    it('Reports bytes written', async function () {
        const queue = new WriteQueue();
        const written = [];
        queue.on(BytesWritten, (bytes) => written.push(bytes));
        queue.setFileHandle({
            write: async (data) => ({ bytesWritten: data.length }),
        });
        queue.push('data\n');
        await queue.shutdown();
        const totalWritten = written.reduce((total, bytes) => total + bytes, 0);
        assert.strictEqual(totalWritten, 5);
    });
});
