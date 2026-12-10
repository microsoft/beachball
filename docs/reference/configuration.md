---
tags:
  - overview
category: doc
---

# Configuration

Beachball works with default settings, but repository and package configuration let you customize its behavior.

## Precedence

Certain options may be overridden at different levels. Except for grouped packages' `disallowedChangeTypes` (see below), options use the following precedence, from highest to lowest:

1. [Command line options](./cli/)
1. [Package-level](#package-config) override (only for supported options)
1. The [repository configuration](#repository-config)
1. Beachball defaults

You can use the [`beachball config`](./cli/config) command to inspect effective configuration values.

Values are **not** recursively merged. Arrays such as `disallowedChangeTypes` replace lower-precedence arrays rather than extending them. Use `null` where supported to clear an inherited restriction.

For packages in a [version group][version-groups], `disallowedChangeTypes` comes only from the group configuration, even if a CLI value is provided. If the group omits this setting or sets it to `null` or `[]`, no change types are disallowed; repository restrictions are not inherited. Packages in a group must not define a non-null package-level `disallowedChangeTypes` value (including `[]`); configure restrictions on the group instead.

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

Alternatively, Beachball v3 supports using TypeScript for the configuration file with `beachball.config.mts`.

```ts
import type { BeachballConfig } from 'beachball';

export default {
  disallowedChangeTypes: ['major'],
  changehint: 'Run "yarn change" to generate a change file',
  groupChanges: true,
} satisfies BeachballConfig;
```

The tables below list the repository config options, grouped by topic. **For the latest list of supported options and complete docs, see the [`RepoOptions` source](https://github.com/microsoft/beachball/blob/main/packages/beachball/src/types/BeachballOptions.ts).**

### Package selection and change detection

<!-- prettier-ignore -->
| Option | Type | Default | Description |
| ------ | ---- | ------- | ----------- |
| `branch` | `string` | see link | Target/comparison branch, optionally including a remote; [see notes on branch choice][branch] |
| `depth` | `number` | | For shallow clones only: depth of git history to consider when fetching |
| `fetch` | `boolean` | `true` | Automatically fetch from git remote before doing git diffs (any command) or publish-branch reconciliation (`publish`) |
| `fromRef` | `string` | | Consider change files modified since this git ref. For `change`/`check`, only affects change-file validation; changed package detection still uses `branch`. |
| `ignorePatterns` | `string[]` | | Ignore changes in files matching these glob patterns ([glob notes][glob-matching]) |
| `scope` | `string[]` | | Only consider package paths matching these patterns ([scoping notes](#scoping)) |

### Change recording

<!-- prettier-ignore -->
| Option | Type | Default | Description |
| ------ | ---- | ------- | ----------- |
| `changeDir` | `string` | `change` | Directory where change files are stored (relative to repo root) |
| `changeFile` | [`ChangeFileOptions`](#changefileoptions) | | Customize change files, including the prompt and whether to include the git email |
| `changehint` | `string` | `'Run "beachball change" to create a change file'` | Hint message for when required change files are missing |
| `commit` | `boolean` | `true` | Commit files created by `change`; if false, stage them instead (does not control `publish` commits) |
| `disallowedChangeTypes` | `ChangeType[] \| null` | | What [change types][change-types] are disallowed (can be overridden by package and version group) |
| `groupChanges` | `boolean` | `false` | Write multiple changes to a single change file ([compare grouping settings][grouping-policies]) |
| `keepChangeFiles` | `boolean` | `false` | Keep consumed change files on disk after bumping (advanced workflows only) |

#### ChangeFileOptions

See the [`ChangeFileOptions` source](https://github.com/microsoft/beachball/blob/main/packages/beachball/src/types/ChangeFileOptions.ts) for full details.

<!-- prettier-ignore -->
| Field | Type | Default | Description |
| ----- | ---- | ------- | ----------- |
| `changeFile.changePrompt` | `(defaultPrompt, pkgName) => questions` | built-in prompt | Callback to customize the type/description questions or add fields to the change file (see types for details) |
| `changeFile.includeEmail` | `boolean` | `true` | Whether to include `git user.email` as `email` in the change file (omitted if `false` or email is unavailable) |

### Version calculation

<!-- prettier-ignore -->
| Option | Type | Default | Description |
| ------ | ---- | ------- | ----------- |
| `bumpDeps` | `boolean` | `true` | Bump dependent packages when their in-repo dependencies are bumped (if B is bumped, and A depends on B, also bump A) |
| `groups` | [`VersionGroupOptions[]`][version-groups] | | Bump these packages together ([see details][version-groups]) |
| `identifierBase` | `'0' \| '1' \| false` | `'0'` | Start prerelease counters at zero or one, or omit the counter |
| `prereleasePrefix` | `string \| null` | | Prerelease prefix, e.g. `"beta"`. Note that if this is specified, packages with change type major/minor/patch will be bumped as prerelease instead. |

#### VersionGroupOptions

These options under the `groups` array define version groups. See the [`VersionGroupOptions` source][group-options-source] for full details. See also [grouping policies][grouping-policies] for how version groups differ from other grouping settings, and the [version group example](../concepts/groups#configuring-version-groups) for a complete configuration.

A package cannot belong to multiple version groups. Beachball rejects configurations with overlapping group membership.

<!-- prettier-ignore -->
| Name | Type | Description |
| ---- | ---- | ----------- |
| `groups[*].name` | `string` | Name of the version group |
| `groups[*].include` | `string \| string[] \| true` | glob pattern(s) for package paths to include (see [notes on globs][glob-matching]). If `true`, include all packages except those matching `exclude`. |
| `groups[*].exclude` | `string \| string[]` | glob pattern(s) for package paths to exclude (see [notes on globs][glob-matching]). |
| `groups[*].disallowedChangeTypes` | `ChangeType[] \| null` | Disallow these change types for the group; see [precedence](#precedence) for inheritance and package-level restrictions. |

### Changelog output

<!-- prettier-ignore -->
| Option | Type | Default | Description |
| ------ | ---- | ------- | ----------- |
| `changelog` | [`ChangelogOptions`](#changelogoptions) | | Changelog rendering, grouping, and metadata options |
| `generateChangelog` | `boolean \| 'md' \| 'json'` | `'md'` | Whether to generate `CHANGELOG.md/json`: `'md'` or `'json'` to generate only that type, `true` both, and `false` neither |
| `transform` | [`TransformOptions`](#transformoptions) | | Transform loaded change-file information in memory (mainly useful during bump/publish) |

#### ChangelogOptions

These options under `changelog` customize the changelog generation (not package version bumping). Some of these can significantly improve [performance in large repos][large-repos].

See the [`ChangelogOptions` source](https://github.com/microsoft/beachball/blob/main/packages/beachball/src/types/ChangelogOptions.ts) for full details and signatures.

<!-- prettier-ignore -->
| Field | Type | Default | Description |
| ----- | ---- | ------- | ----------- |
| `changelog.groups` | [`ChangelogGroupOptions[]`][changelog-groups] | | Options for grouping packages together in a single changelog; see [changelog group settings][changelog-groups] for details |
| `changelog.maxVersions` | `number` | | Limit the number of versions retained in changelogs (see [large repo perf][large-repos]) |
| `changelog.includeCommitHashes` | `boolean` | `true` | Include associated change commit hashes in changelog data; disable to avoid those git lookups (see [large repo perf][large-repos]) |
| `changelog.uniqueFilenames` | `boolean` | `false` | Add a package-name hash to changelog filenames (see [large repo perf][large-repos]); existing files are renamed when enabled |
| `changelog.renderMainHeader` | `(packageChangelog) => string \| Promise<string>` | | Customize the `CHANGELOG.md` file header |
| `changelog.renderPackageChangelog` | `(renderInfo) => string \| Promise<string>` | | Use this for full custom rendering of the entire `CHANGELOG.md` section for a package version |
| `changelog.customRenderers` | `ChangelogRenderers` | | Fine-grained custom renderers for individual parts of `CHANGELOG.md` |

##### ChangelogGroupOptions

These options under the `changelog.groups` array define grouped changelogs. See the [`ChangelogGroupOptions` source][group-options-source] for full details, or the [grouping page](../concepts/groups#grouped-changelogs) for a complete example and the resulting output.

<!-- prettier-ignore -->
| Name | Type | Description |
| ---- | ---- | ----------- |
| `changelog.groups[*].mainPackageName` | `string` | The main package which a group of changes bubbles up to. |
| `changelog.groups[*].include` | `string \| string[] \| true` | glob pattern(s) for package paths to include (see [notes on globs][glob-matching]). If `true`, include all packages except those matching `exclude`. |
| `changelog.groups[*].exclude` | `string \| string[]` | glob pattern(s) for package paths to exclude (see [notes on globs][glob-matching]). |
| `changelog.groups[*].changelogPath` | `string` | Put the grouped changelog file under this directory. Can be relative to the root, or absolute. |

#### TransformOptions

`transform.changeFiles(changeInfo, changeFilePath, { command })` returns the change information used by the current command. It runs on applicable change files in memory and does not write transformed values back to the JSON files. Use `command` to restrict a transform to a particular command when needed.

(See the [`TransformOptions` source][BeachballOptions] for full details.)

### npm registry and artifacts

<!-- prettier-ignore -->
| Option | Type | Default | Description |
| ------ | ---- | ------- | ----------- |
| `access` | `'public' \| 'restricted'` | as configured for npm | Publish access level for scoped package names (e.g. `@foo/bar`) - should **almost always** be `'public'` |
| `authType` | `'authtoken' \| 'password'` | `'authtoken'` | Authentication type when explicitly providing an npm token |
| `defaultNpmTag` | `string` | `'latest'` | Fallback npm `dist-tag` (npm does **not** allow publishing packages without a `dist-tag`) |
| `npmReadConcurrency` | `number` | `5` | Maximum concurrency for reading package versions from the registry (see `concurrency` for write operations) |
| `packToPath` | `string` | | Instead of publishing to npm, pack packages to tgz files in numbered subfolders under this path, based on dependency tree layers (leaves first) |
| `publishRoot` | `string \| (({ packageRoot, options }) => string)` | | Run `npm publish`/`pack` from this directory instead of the package root. This is for _advanced scenarios only_; see types for details. |
| `registry` | `string` | as configured for npm | npm registry to use (required if you've explicitly [configured authentication](../guides/publishing#npm-authentication) for beachball) |
| `retries` | `number` | `3` | Number of retries for a package publish before failing |
| `tag` | `string` | `defaultNpmTag` or `'latest'` | Package npm `dist-tag` when published (does not create a corresponding git tag) |

### Publishing and git updates

<!-- prettier-ignore -->
| Option | Type | Default | Description |
| ------ | ---- | ------- | ----------- |
| `bump` | `boolean` | `true` | Whether the `publish` command should bump package versions (disabling this is an advanced workflow, not a dry-run) |
| `commitMessage` | `(options, packageInfos, bumpInfo?) => string \| undefined` | | Customize the commit message for the `change` and `publish` commands. For `publish`, this is overridden by the `--message` CLI option, and receives the post-bump `packageInfos` and `bumpInfo`. |
| `concurrency` | `number` | `1` | Maximum concurrency for write operations, such as npm publish and hook calls, respecting dependency order (see also `npmReadConcurrency`) |
| `getGitTag` | `(pkg, defaultTag) => string \| string[] \| null` | | Get custom package-specific git tag(s); return `null` to skip tagging a package. `defaultTag` includes the package name and version (e.g. `foo_v1.0.1`). Tags differing from `defaultTag` are force-pushed to update existing remote tags if needed. |
| `gitTags` | `boolean` | `true` | Whether to create git tags for published package versions (e.g. `foo_v1.0.1`). `getGitTag` can override this per package. |
| `hooks` | [`HooksOptions`](#hooksoptions) | | Run lifecycle callbacks at specific release phases |
| `publish` | `boolean` | `true` | Whether the `publish` command should publish to npm (disabling this has no impact on git updates) |
| `push` | `boolean` | `true` | Whether the `publish` command should commit, tag, and push to the remote git branch (disabling this has no impact on npm publishing) |

#### HooksOptions

The `hooks` option provides lifecycle callbacks that are run during the bumping and publishing process. Available hooks include `prebump`, `postbump`, `prepublish`, `postpublish`, and `precommit`. See the [`HooksOptions` source][BeachballOptions] for details. <!-- the hook descriptions are complex and shouldn't be repeated here -->

## Package config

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
| `disallowedChangeTypes` | `ChangeType[] \| null` | | Disallowed [change types][change-types] specifically for this package |
| `tag` | `string` | `defaultNpmTag` or `'latest'` | Package npm `dist-tag` when published (does not create a corresponding git tag) |
| `defaultNpmTag` | `string` | `'latest'` | Fallback npm `dist-tag` (npm does **not** allow publishing packages without a `dist-tag`) |
| `gitTags` | `boolean` | `true` | Whether to create a git tag for this package (e.g. `foo_v1.0.1`). Can be overridden by `getGitTag`. |
| `shouldPublish` | `false \| undefined` | | **Advanced use only:** set to `false` if this package should **not** be published to npm, but you still want it to require change files and receive version bumps, changelog generation, and git tags during the publish process. (In most cases you should use `private: true` in `package.json` instead. This setting is ignored for a package with `private: true`, and **cannot** be used to force npm publishing.) |

## Implementation notes

### Glob matching

Glob matching is implemented using Node's built-in glob support, which is based on [`minimatch`](https://www.npmjs.com/package/minimatch) with [the options in this file](https://github.com/nodejs/node/blob/main/lib/internal/fs/glob.js) and supports most glob syntax.

- Patterns are relative to the repo or project root.
- Patterns must use **forward slashes** as directory separators.
- For `ignorePatterns` only, patterns without a `/` match filenames at any depth. Scope and group patterns match the full relative package path.
- Case-sensitive matching behavior varies by OS, so it's best to ensure the patterns follow the actual casing used by files.
- Unless otherwise noted (such as for `scope`), using gitignore-style negated patterns to modify previous matches is not supported.

### Scoping

The `scope` option allows limiting which packages are considered. You can set it in the config file if it should always apply, or on the command line for a specific operation.

This option takes a list of patterns which are matched against package paths. Patterns are relative to the monorepo root and should use forward slashes. Negations **are** supported, similar to how gitignore works.

Example: with this config, Beachball will only consider packages under `packages/foo` (excluding `packages/foo/bar`).

```json
{
  "scope": ["packages/foo/*", "!packages/foo/bar"]
}
```

On the command line, this could be specified as `--scope 'packages/foo/*' --scope '!packages/foo/bar'` (don't forget the quotes!).

:::warning
If you use `scope` options to separately publish multiple sets of packages in the repo, `groupChanges` is not supported (see [issue #609](https://github.com/microsoft/beachball/issues/609)).
:::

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

[version-groups]: #versiongroupoptions
[changelog-groups]: #changeloggroupoptions
[grouping-policies]: ../concepts/groups#choosing-a-grouping-policy
[glob-matching]: #glob-matching
[group-options-source]: https://github.com/microsoft/beachball/blob/main/packages/beachball/src/types/ChangelogOptions.ts
[BeachballOptions]: https://github.com/microsoft/beachball/blob/main/packages/beachball/src/types/BeachballOptions.ts
[branch]: #specifying-the-target-branch-and-remote
[large-repos]: ../guides/large-repos
[change-types]: ../concepts/change-types
