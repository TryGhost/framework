# Shared tooling configuration

These packages are copied from [TryGhost/Ghost](https://github.com/TryGhost/Ghost)
so framework packages build, lint and test the same way as Ghost's packages and
can move into Ghost without edits.

Copied from Ghost commit
[`edc75e0d4cc6bfec7e6f3210c301fcb7acc777e3`](https://github.com/TryGhost/Ghost/tree/edc75e0d4cc6bfec7e6f3210c301fcb7acc777e3/tools/configs):

| Directory     | Package                    | Copied                                                                                           |
| ------------- | -------------------------- | ------------------------------------------------------------------------------------------------ |
| `typescript/` | `@internal/cfg-typescript` | Unchanged                                                                                        |
| `vitest/`     | `@internal/cfg-vitest`     | Unchanged                                                                                        |
| `eslint/`     | `@internal/cfg-eslint`     | Unchanged (its README links to Ghost-only paths)                                                 |
| `oxlint/`     | `@internal/cfg-oxlint`     | Four rule files and `tsconfig.json` unchanged; `plugin.ts` and `package.json` register only them |

Ghost's other Oxlint rules read files that exist only in the Ghost repository,
so they are not copied.

**Make changes in Ghost first**, then copy the changed files here and update the
commit above. Do not edit these files only in framework.
