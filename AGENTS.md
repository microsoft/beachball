# Beachball agent instructions

## Repository essentials

Beachball automates semantic version bumping, changelog generation, and npm publishing for monorepos and single-package repos. The main deliverable is the `beachball` npm package.

- Use Yarn 4 with `nodeLinker: node-modules`; never use `npm install`. Shared dependency catalogs are in [.yarnrc.yml](./.yarnrc.yml).
- Use a supported Node version from [package.json](./package.json). TypeScript files can run directly with `node` without extra flags. The `beachball` and `p-graph` packages output CommonJS; other packages use ESM.
- `main` targets Beachball v3 (alpha) and allows breaking changes. `v2` is the stable release branch; non-breaking changes should target `v2`.

## Compatibility

Be conservative in designing new APIs and in any changes to the bump/publish algorithm. Very large repositories may depend on even undocumented behavior, so identify compatibility risks before changing existing behavior and preserve it unless the change is intentional. Cover affected behavior with focused regression tests. Explicitly flag breaking changes and document migration steps.

The implementation details of `updateRelatedChangeType` are extremely performance-sensitive. Be careful and conservative in any changes to logic in that function, `bumpInMemory`, and `publish`.

## Where to work

See [README.md](./README.md) for the package and tooling overview.

- Shared build, test, and lint configuration: [scripts/config](./scripts/config). Lage orchestrates workspace tasks via [lage.config.js](./lage.config.js).
- Actions and Yarn plugins: source changes require rebuilding and committing their generated bundles with `yarn build` and `yarn bundle`. Action output is under `dist/`; plugin output is `dist/plugin.js`. See [yarn-plugins/README.md](./yarn-plugins/README.md).
- Renovate presets and scripts are under `renovate/`; its README is auto-updated. Pending Beachball change files are JSON under `change/`.

### Beachball source map

Paths below are under [packages/beachball/src](./packages/beachball/src):

- `cli.ts`: command dispatch.
- `commands/`: command implementations.
- `bump/`: version calculation; `bumpInMemory` is the core algorithm.
- `changefile/`: reading, writing, and prompting for change files.
- `changelog/`: Markdown and JSON changelog generation.
- `monorepo/`: package discovery, dependency graph, and package groups.
- `publish/`: dependency-ordered publishing and git tagging.
- `git/`: git wrappers using nano-spawn.
- `options/`: CLI argument parsing and configuration loading.
- `validation/`: pre-command validation.
- `types/`: interfaces, including the central `BeachballOptions` type.

`getOptions()` returns raw `cliOptions` and merged `options`; precedence is CLI arguments, repository configuration, then defaults (highest first).

## Build and validation

Run `yarn --immutable` before build/test/lint. The documentation site has a separate install (see below).

### Package-level commands

For a single-package change, validate that package first. From `packages/<name>`:

| Task                                    | Command                    |
| --------------------------------------- | -------------------------- |
| Build                                   | `yarn build`               |
| Test (packages other than `beachball`)  | `yarn test`                |
| `beachball`: all tests in correct order | `yarn test:all`            |
| `beachball`: unit tests                 | `yarn test:unit`           |
| `beachball`: functional tests           | `yarn test:func`           |
| `beachball`: E2E tests                  | `yarn test:e2e`            |
| Single test file/name, any package      | `yarn test <path or name>` |
| Update intentional snapshot changes     | `yarn update-snapshots`    |

In `beachball`, do not use `test:*` commands for a single test. Prefer package scripts; do not run `jest` or `tsc` directly from the repo root. If a binary is necessary, use `yarn run -T <binary>`.

### Full-repo validation and commits

Before each commit, run these commands from the root in order:

1. `yarn build` (runs `lage build bundle`).
2. `yarn lint` (includes ESLint, depcheck, and syncpack).
3. `yarn test`.

Build and lint must pass with zero warnings. These are also the full-repo validation commands; CI checks are defined in [.github/workflows/pr.yml](./.github/workflows/pr.yml).

The pre-commit hook formats staged files with Prettier via `lint-staged`. Do not run `yarn format`, Prettier, or formatting checks after routine edits. Only run formatting explicitly requested by the user, when preparing a PR without committing locally, or to diagnose a formatting failure.

### Pull requests

- Use the `/beachball-change-file` skill to generate a change file if needed when preparing a PR.
- Check whether documentation or CLI help updates are needed.
- Do not list automatic CI commands as validation in PR descriptions.

## Code and tests

- Pass an explicit `cwd`; `process.cwd()` and `process.chdir()` are banned. `process.exit()` is allowed only in `cli.ts`.
- Import from `fs/promises` directly, not through `fs.promises`, so Jest can mock it.
- Prefix unused parameters with `_`.
- Use sentence case for Markdown headings and do not manually wrap Markdown lines except in code blocks.

`packages/beachball` uses Jest via Babel with three projects: unit (`src/__tests__/`, no filesystem), functional (`src/__functional__/`, real filesystem), and E2E (`src/__e2e__/`, full commands with verdaccio). Fixtures and mock factories live in `src/__fixtures__/`.

- Import Jest APIs from `@jest/globals`.
- Prefer real generators or `__fixtures__` helpers over hand-building complex `PackageInfos`, `ChangeInfo`, `BumpInfo`, or `BeachballOptions` objects. For complex parameters, consider a test wrapper that supplies common defaults.
- Tests that write to the console must call `initMockLogs()`. Logs are Beachball's UI; prefer complete inline output snapshots when practical.
- Prefer complete assertions (`toEqual({...})`, `toEqual([...])`) over partial matchers.

## Documentation

The VuePress site is under `docs/`. Ignore `docs/v2/` unless the task explicitly targets v2 documentation. New options and commands require docsite updates.

### Content

- Verify behavior claims against the relevant implementation and tests, including package READMEs. Do not infer supported flags from shared CLI parsing or generalize behavior across commands.
- Keep option scope and precedence explicit: retain shared settings in both repository and package references, and list precedence highest first.
- Organize around the reader's task. Keep small, cohesive topics together rather than splitting them solely to fit a guide/reference taxonomy. Keep command-specific side effects on the individual command pages and algorithm explanations focused on the commands that use them.

### Navigation and links

- Add new pages to the sidebar in [docs/.vuepress/config.ts](./docs/.vuepress/config.ts). Prefer path entries that inherit page H1 text over separate label overrides.
- When moving pages, update incoming relative links and absolute docsite URLs throughout the repo, including READMEs, CLI text, and affected snapshots. Preserve old public URLs with redirects and changed public fragments with compatible anchors unless the user excludes that work.
- Validate destinations and fragments; a successful docs build alone does not establish that repo-wide links are current.

### Validation

From `docs/`, run `yarn --immutable` to install its dependencies, then `yarn docs:build` to validate.
