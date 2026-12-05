---
tags:
  - cli
category: doc
---

# `bump`

Bump versions, generate changelogs, and clean up change files locally. This command does **not** publish to npm or commit/push to git.

This is the same logic that is used by the `publish` command, so you can use this command as a local dry run to see what changes would be made.

Since this affects files locally only, it's up to you to synchronize the package versions in the remote git repo as well as the npm registry after running this command. (Or if you were using it for testing, simply revert the local changes and run `beachball publish`.)

```bash
$ beachball bump
```

### Options

[Common options](./#common-options) also apply for this command. Run `beachball bump --help` to see the full list of options.

Most options can also be specified in the [configuration file](../configuration), which is generally preferable as it's easier to read and maintain.

<!-- prettier-ignore -->
| Option | Description |
| ------ | ----------- |
| `--keep-change-files` | don't delete the change files from disk after bumping |
| `--prerelease-prefix` | prerelease prefix (e.g. `beta`) for packages that will receive a prerelease bump |
