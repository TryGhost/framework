# Agent Notes

## Repository Shape

This is a pnpm/Nx monorepo for `@tryghost/*` framework packages. The root
workspace owns shared tooling; package source, tests, and package READMEs live
under `packages/*`.

Use the repo-pinned package manager:

```bash
corepack pnpm install --frozen-lockfile
```

The local Node version is pinned in `.nvmrc` to Node 24. CI runs tests on Node
22, 24 and 26, so avoid introducing APIs that do not work on Node 22 unless
the package support policy is changed deliberately.

## Common Commands

Run these from the repository root:

```bash
corepack pnpm lint
corepack pnpm format:check
corepack pnpm test:ci
```

For a package-local loop:

```bash
cd packages/<package-name>
corepack pnpm test
corepack pnpm lint
```

Most package tests run with Vitest coverage. The shared coverage thresholds are
90% lines, 90% functions, 90% statements, and 80% branches. TypeScript packages
with source in `src/` need a package-level `vitest.config.ts` coverage include
that measures `src/**`.

## New And Converted Packages

New packages, and existing packages converted to TypeScript, follow Ghost's
[internal package golden path](https://github.com/TryGhost/Ghost/blob/main/packages/README.md)
so they can move into Ghost unchanged. Start from `tools/package-template`, which is
Ghost's `packages/_template` with these published-package differences:

- `version` is a real semver version, starting at `0.0.0`, not `"private"`;
- there is no `"private": true` and no `ghostPackage` field;
- `publishConfig.access` is `public`, and `repository.url` points at this repo;
- the README describes a published package instead of an internal one.

To create a package, copy `tools/package-template` to `packages/<name>` and replace
`{{NAME}}`, `{{DESCRIPTION}}` and `{{DIRECTORY}}` (`packages/<name>`). The
template lives outside `packages/` so the workspace and the publish workflow
skip it.

The shared configs in `tools/configs/` are copied from Ghost; see its README and
change them in Ghost first. TypeScript's `tsc` comes from `@typescript/native`;
the catalog's `typescript` entry is Ghost's TypeScript 6 shim for
typescript-eslint and has no `tsc` binary.

When a package is converted, add its `src/**/*.ts` and `test/**/*.ts` globs to
the two `tools/package-template` overrides in `.oxlintrc.json`, which turn on Ghost's
`ghost-custom/*` rules. Unconverted packages keep the existing Oxlint checks.
`pnpm lint` runs Oxlint and then every package's own `lint` script.

## CI And Release Notes

The Test workflow installs with pnpm, checks formatting, runs `pnpm lint`, and runs
affected package tests on pull requests. Pushes to `main` run the full
`pnpm test:ci` suite. The stable required check is `All tests pass`.

Publishing is handled by `.github/workflows/publish.yml` after Nx release
commits. Use the root `pnpm ship:*` scripts for versioning; they run the
pre-ship test gate before creating release commits and tags.

## Cleanup Boundaries

Keep package-specific usage detail in the relevant package README. Add a root
`docs/` page only when the topic spans multiple packages and would make this
file or the root README hard to scan.

Generated build output, package `coverage/` folders, `node_modules/`, Nx cache,
and TypeScript build info are ignored. Do not commit generated artifacts unless
a package explicitly publishes that artifact from source control.
