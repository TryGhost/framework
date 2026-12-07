# Bunyan Rotating Filestream

## Install

`npm install @tryghost/bunyan-rotating-filestream --save`

or

`pnpm add @tryghost/bunyan-rotating-filestream`

## Purpose

A rotating file stream for the [bunyan](https://github.com/trentm/node-bunyan) logger, supporting period-based and size-based rotation, gzip compression of archives, and limits on the number and total size of archived files.

## Usage

Create a bunyan logger using the stream:

```js
const log = bunyan.createLogger({
    name: 'foo',
    streams: [
        {
            stream: new RotatingFileStream({
                path: '/var/log/foo.log',
                period: '1d', // daily rotation
                totalFiles: 10, // keep up to 10 backup copies
                rotateExisting: true, // Give ourselves a clean file when we start up, based on period
                threshold: '10m', // Rotate log files larger than 10 megabytes
                totalSize: '20m', // Don't keep more than 20mb of archived log files
                gzip: true, // Compress the archive log files to save space
            }),
        },
    ],
});
```

Other options include `startNewFile` to always open a new file on start-up.

### Backup file names

By default backups are numbered before the extension: `foo.log` rotates to
`foo.0.log`, `foo.1.log`, and so on. Put `%N` in `path` to choose where the
number goes. The current file drops `%N` and the separator before it:

| `path`       | Current file | Backups                  |
| ------------ | ------------ | ------------------------ |
| `foo.log`    | `foo.log`    | `foo.0.log`, `foo.1.log` |
| `foo_%N.log` | `foo.log`    | `foo_0.log`, `foo_1.log` |
| `foo.log.%N` | `foo.log`    | `foo.log.0`, `foo.log.1` |

`foo.log.%N` gives the same names as bunyan's built-in `rotating-file` stream.

### Flushing

Writes are queued and written asynchronously, so a process that exits right
after logging can lose the last lines. `flush()` drains everything written so
far to disk and leaves the stream open:

```js
log.error('fatal boot error');
await stream.flush();
process.exit(1);
```

Use `end()` instead when shutting the stream down for good — it also drains the
queue, but closes the file handles and stops rotation.

## Develop

This is a mono repository, managed with [Nx](https://nx.dev).

Follow the instructions for the top-level repo.

1. `git clone` this repo & `cd` into it as usual
2. Run `pnpm install` to install top-level dependencies.

## Run

- `pnpm dev`

## Test

- `pnpm lint` runs oxlint
- `pnpm test` runs lint and tests

## Credit

Many thanks to @Rcomian for their work on the original bunyan-rotating-file-stream project, this project borrows lots of the code and all of the ideas in the original.

# Copyright & License

Copyright (c) 2013-2026 Ghost Foundation - Released under the [MIT license](LICENSE).
