---
tags:
  - cli
category: doc
---

# `publish`

Bumps package versions, publishes to the npm registry, and pushes file updates and tags to the git remote. (A separate `beachball bump` is not required first.)

By default, this updates dependency ranges, generates changelogs, and removes consumed change files. The registry phase publishes versions and updates npm dist-tags; the git phase commits and pushes release updates and version tags. Flags and configuration can disable individual steps.

See the [publish algorithm](../../concepts/publish-algorithm) for the full sequence of validation, npm publishing, and git updates.

### Options

[Common options](./#common-options) also apply for this command. Run `beachball publish --help` to see the full list of options.

Most options can also be specified in the [configuration file](../configuration), which is generally preferable as it's easier to read and maintain.

<!-- prettier-ignore -->
| Option | Default | Description |
| ------ | ------- | ----------- |
| `--access` | as configured for npm | Publish [access level](https://docs.npmjs.com/cli/v11/commands/npm-publish#access): `'restricted'` or `'public'`. This should **almost always** be set to `'public'`. |
| `--auth-type`, `-a` | `'authtoken'` | npm auth type if manually providing `BEACHBALL_NPM_TOKEN` env var or `--token`: `'authtoken'` or `'password'` |
| `--git-tags`, `--no-git-tags` | `true` (`--git-tags`) | whether to create git tags for published package versions |
| `--keep-change-files` | | don't delete the change files from disk after bumping |
| `--message` , `-m` | `'applying package updates'` | custom commit message |
| `--prerelease-prefix` | | prerelease prefix (e.g. `beta`) for packages that will receive a prerelease bump |
| `--publish`, `--no-publish` | `true` (`--publish`) | whether to publish to the npm registry |
| `--push`, `--no-push` | `true` (`--push`) | whether to commit changes and push them back to the git remote |
| `--registry` , `-r` | as configured for npm | npm registry for fetching package versions and/or publishing (must be explicitly set if `BEACHBALL_NPM_TOKEN` env var or `--token` is provided) |
| `--retries` | `3` | number of retries for a package publish before failing |
| `--tag` , `-t` | configured `tag` or `defaultNpmTag`, otherwise `'latest'` | npm dist-tag (does not determine version bump or create a matching git tag) |
| `--token` , `-n` | | Not recommended; use `BEACHBALL_NPM_TOKEN` env var or [see alternatives](../../guides/publishing#npm-authentication) |
| `--verbose` | `false` | prints additional information to the console |
| `--yes` , `-y` | if CI detected, `true` | skips the prompts for publish |

### Automated publishing (CI integration)

See the [publishing guide](../../guides/publishing) for details about how to handle git and npm authentication while publishing, as well as complete example workflows.

Note that if running `beachball publish` manually on your local machine, there's the additional option of authenticating with `npm` via `npm login`.

### Recovering from failed publish

If the `publish` command fails partway through, after some versions have been published to the registry, you'll need to run [`beachball sync`](./sync) and commit the changes.
