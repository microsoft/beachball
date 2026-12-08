---
tags:
  - overview
category: doc
---

# Configuration

Beachball works with default settings, but repository and package configuration let you customize its behavior.

## Repository config

Most often, Beachball config is stored in `beachball.config.js`, but Beachball will check for the following files under the **project root directory** (usually the repo root):

- `"beachball"` key inside `package.json`
- `beachball.config.[cm]?[jt]s`
- `.beachballrc` (JSON) or `.beachballrc.json`
- `.beachballrc.[cm]?[jt]s`
- any of the above (except `package.json`) under a `.config` directory

:::warning
Beachball v3 changed the search order and removed support for YAML files and searching up from the project root to find the config file. See the [migration guide](../upgrading-to-v3#config-loading-changes) for details.
:::

The `beachball.config.js` example below uses JSDoc type annotations to enable intellisense in some editors (these are optional).

```js
// @ts-check
/** @type {import('beachball').BeachballConfig} */
const config = {
  disallowedChangeTypes: ['major'],
  changehint: 'Run "yarn change" to generate a change file',
  groupChanges: true,
};
module.exports = config;
```

### Precedence

Certain options may be overridden at [package level](#package-options) or [group level](../concepts/groups#version-groups), as well as by [CLI options](./cli/). Options use the following precedence, from highest to lowest:

1. Explicit command line options
1. Version group-level override (only for supported options)
1. Package-level override (only for supported options)
1. The repository configuration
1. Beachball defaults

Values are **not** recursively merged. Arrays such as `disallowedChangeTypes` replace lower-precedence arrays rather than extending them. Use `null` where supported to clear an inherited restriction, as in the package example above.

You can use the [`beachball config`](./cli/config) command to inspect effective configuration values.

## Options

The tables below list repository options. Options that also support package-level configuration are listed under [package options](#package-options). Many options can also be set as [CLI options](./cli/).

**For the latest full list of supported options, see the [`RepoOptions` source](https://github.com/microsoft/beachball/blob/main/packages/beachball/src/types/BeachballOptions.ts).**

<!-- prettier-ignore -->
| Option | Type | Default | Description |
| ------ | ---- | ------- | ----------- |
| `access` | `'public' \| 'restricted'` | as configured for npm | Publish access level for scoped package names (e.g. `@foo/bar`) - should **almost always** be `'public'` |
| `authType` | `'authtoken' \| 'password'` | `'authtoken'` | Authentication type when explicitly providing an npm token |
| `branch` | `string` | [see notes][5] | Target branch; [see notes][5] |
| `bump` | `boolean` | `true` | Whether to bump packages during during the `publish` command (disabling this is an advanced workflow, not a dry-run) |
| `bumpDeps` | `boolean` | `true` | Bump dependent packages when their in-repo dependencies are bumped (if B is bumped, and A depends on B, also bump A) |
| `changeFile` | [`ChangeFileOptions`][1] | | Customize change files, including the prompt and whether to include the git email |
| `changehint` | `string` | `'Run "beachball change" to create a change file'` | Hint message for when required change files are missing |
| `changeDir` | `string` | `change` | Directory where change files are stored (relative to repo root) |
| `changelog` | [`ChangelogOptions`][2] | | Changelog rendering, grouping, and metadata options |
| `commit` | `boolean` | `true` | Commit files created by `change`; if false, stage them instead (does not control `publish` commits) |
| `commitMessage` | `(options, packageInfos, bumpInfo?) => string \| undefined` | | Customize the commit message for the `change` and `publish` commands. For `publish`, this is overridden by the `--message` CLI option (or `message` config value), and receives the post-bump `packageInfos` and `bumpInfo`. |
| `concurrency` | `number` | `1` | Maximum concurrency for write operations, such as npm publish and hook calls, respecting dependency order (see also `npmReadConcurrency`) |
| `defaultNpmTag` | `string` | `'latest'` | The default `dist-tag` used for npm publishing |
| `depth` | `number` | | Git history depth for shallow-clone fetches |
| `disallowedChangeTypes` | `ChangeType[] \| null` | | What change types are disallowed |
| `fetch` | `boolean` | `true` | Fetch from remote before git diffs and publish-branch reconciliation |
| `fromRef` | `string` | | For `bump` and `publish`, consider change files added since this git ref. |
| `generateChangelog` | `boolean \| 'md' \| 'json'` | `'md'` | Whether to generate `CHANGELOG.md/json`: `'md'` or `'json'` to generate only that type, `true` both, and `false` neither |
| `getGitTag` | `(pkg, defaultTag) => string \| string[] \| null` | | Get custom package-specific git tag(s); return `null` to skip tagging a package. Tags differing from `defaultTag` are force-pushed to update existing remote tags; default version tags are assumed to be unique. |
| `gitTags` | `boolean` | `true` | Whether to create git tags for published package versions (e.g. `foo_v1.0.1`). `getGitTag` can override this per package. |
| `groups` | [`VersionGroupOptions[]`][3] | | Bump these packages together ([see details][3]) |
| `groupChanges` | `boolean` | `false` | Write multiple changes to a single change file |
| `hooks` | [`HooksOptions`][4] | | Run lifecycle callbacks at specific release phases |
| `identifierBase` | `'0' \| '1' \| false` | `'0'` | Start prerelease counters at zero or one, or omit the counter |
| `ignorePatterns` | `string[]` | | Ignore changed files matching these glob patterns ([glob notes][6]) |
| `keepChangeFiles` | `boolean` | `false` | Keep consumed change files on disk after bumping. |
| `npmReadConcurrency` | `number` | `5` | Maximum concurrency for reading package versions from the registry (see `concurrency` for write operations) |
| `prereleasePrefix` | `string \| null` | | Prerelease prefix, e.g. `"beta"`. Note that if this is specified, packages with change type major/minor/patch will be bumped as prerelease instead. |
| `packToPath` | `string` | | Instead of publishing to npm, pack packages to tgz files in numbered subfolders under this path, based on dependency tree layers (leaves first) |
| `publish` | `boolean` | `true` | Whether to publish to npm (disabling this has no impact on git updates) |
| `publishRoot` | `string \| (({ packageRoot, options }) => string)` | | Run `npm publish`/`pack` from this directory instead of the package root. This is for _advanced scenarios only_; the user is responsible for ensuring that the directory contains all appropriate contents (likely via a prepublish hook), including `package.json` reflecting version bumps. A string is resolved relative to each package root and must be relative. A function receives an object with the absolute package root and resolved beachball options, and may return a relative or absolute path. |
| `push` | `boolean` | `true` | Whether to commit, tag, and push to the remote git branch during the `publish` command (disabling this has no impact on npm publishing) |
| `registry` | `string` | as configured for npm | npm registry to use (required if you've explicitly [configured authentication](../guides/publishing#npm-authentication) for beachball) |
| `retries` | `number` | `3` | Number of retries for a package publish before failing |
| `scope` | `string[]` | | Only consider package paths matching these patterns ([see details](#scoping)) |
| `tag` | `string` | see notes | npm `dist-tag` when publishing. Defaults to `defaultNpmTag` or `'latest'` (npm does NOT allow publishing packages without a `dist-tag`). Does not create a corresponding git tag. |
| `transform` | [`TransformOptions`][4] | | Transform loaded change-file information in memory. |

[1]: https://github.com/microsoft/beachball/blob/main/packages/beachball/src/types/ChangeFileOptions.ts
[2]: https://github.com/microsoft/beachball/blob/main/packages/beachball/src/types/ChangelogOptions.ts
[3]: ../concepts/groups#version-groups
[4]: https://github.com/microsoft/beachball/blob/main/packages/beachball/src/types/BeachballOptions.ts
[5]: #specifying-the-target-branch-and-remote
[6]: #glob-matching

### Glob matching

Glob matching is implemented using Node's built-in glob support, which is based on [`minimatch`](https://www.npmjs.com/package/minimatch) with [these options](https://github.com/nodejs/node/blob/6a3d80fb49c50494fe987a22708634ce720e9272/lib/internal/fs/glob.js#L112) and supports most glob syntax.

- Patterns are relative to the repo or project root.
- Patterns should use forward slashes.
- Case-sensitive matching behavior varies by OS, so it's best to ensure the patterns follow the actual casing used by files.
- Unless otherwise noted (such as for `scope`), using gitignore-style negated patterns to modify previous matches is not supported.

### Scoping

The `scope` option allows limiting which packages are considered. You can set it in the config file if it should always apply, or on the command line for a specific operation.

This option takes a list of patterns which are matched against package paths. Patterns are relative to the monorepo root and should use forward slashes. Negations **are** supported, similar to how gitignore works.

Example: with this config, `beachball` will only consider packages under `packages/foo` (excluding `packages/foo/bar`).

```json
// in beachball.config.js or root package.json "beachball"
{
  "scope": ["packages/foo/*", "!packages/foo/bar"]
}
```

On the command line, this could be specified as `--scope 'packages/foo/*' --scope '!packages/foo/bar'` (don't forget the quotes!).

> Note: if you have multiple sets of packages in the repo with different scopes, `groupChanges` is not supported.

### Specifying the target branch and remote

The `branch` option is the official target branch to compare against when determining changes.

#### Repos which may have forks

If you have a public GitHub repo or another situation where **any** contributions might come from a fork, `branch` should use the **name only (no remote)** (since users can choose arbitrary names for their own remote and the official remote):

```json
// in beachball.config.js or root package.json "beachball"
{
  "branch": "main"
}
```

To ensure Beachball can reliably determine which local remote name corresponds to the official remote, set `repository` in the repo root `package.json`:

```json
// repo root package.json
{
  "repository": {
    "type": "git",
    // your repository URL here (most formats are supported)
    "url": "https://github.com/microsoft/beachball"
  }
}
```

#### Repos with a single remote (mostly Azure DevOps)

If **all** your contributors use branches on a single remote (as opposed to forking), you can specify the remote name as part of the `branch` setting. This is almost always the model used in internal Azure DevOps repos. (Do NOT use this approach for public GitHub repos.)

```json
// in beachball.config.js or root package.json "beachball"
{
  "branch": "origin/main"
}
```

For safety as a fallback, it's still recommended to set `repository` in your repo root `package.json` as detailed above.

#### How Beachball determines the branch and remote

If `branch` is not specified, the resolver uses the selected remote's default branch when available, falling back to Git's `init.defaultBranch` or `master`.

If `branch` doesn't include a remote name, Beachball looks for a configured git remote matching the root `package.json`'s `repository` field. (`repository` resolution is strict in v3: it will exit with an error if there's no matching remote.) Otherwise, the fallback is `upstream` if defined, `origin` if defined, or the first defined remote.

the git resolver chooses a default from the configured remotes. Set `repository` or an appropriate `branch` value rather than relying on this fallback in a multi-remote setup.

All the fallback logic involves git operations, so especially in large repos, it's best to give Beachball a hint for efficiency:

- For **GitHub repos** which accept contributions from **forks**, remember that not all contributors use the same remote names. So it's recommended to set `package.json` `repository`, and set `branch` in the Beachball config **without a remote name**.
- For **Azure DevOps repos** where forking is not used, it's probably safe to include the remote name in the `branch` setting (e.g., `origin/main`).

## Package options

Package-level options are set under the `beachball` key in a package's `package.json`. For example:

```json
{
  "name": "foo",
  "version": "1.0.0",
  "beachball": {
    "disallowedChangeTypes": null
  }
}
```

**Only the following options are supported.** See [precedence](#precedence) for interaction with repo options. You can use the [`beachball config`](./cli/config) command to inspect effective configuration values.

<!-- prettier-ignore -->
| Option | Type | Default | Description |
| ------ | ---- | ------- | ----------- |
| `disallowedChangeTypes` | `ChangeType[] \| null` | | Restrict allowed change types; version groups have their own restrictions. |
| `tag` | `string` | `defaultNpmTag` | npm dist-tag, not a git tag. An empty value falls back to `defaultNpmTag` or `'latest'`. |
| `defaultNpmTag` | `string` | `'latest'` | Fallback npm dist-tag. npm publication always uses a dist-tag. |
| `gitTags` | `boolean` | `true` | Create version tags such as `foo_v1.0.1`; `getGitTag` can override this per package. |
| `shouldPublish` | `false \| undefined` | | Skip npm publish/pack while retaining change files, version bumps, tags, and changelogs. Normally use `private: true` instead. |
