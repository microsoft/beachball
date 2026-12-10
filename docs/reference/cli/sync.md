---
tags:
  - cli
category: doc
---

# `sync`

Synchronizes the local `package.json` version number of each package to the current version (or the given `dist-tag`) in the npm registry. This is useful for helping get a repo back into a valid state after publishing fails partway through.

By default, the local version will only be updated if it's **older** than the version the specified `dist-tag` points to. Use `--force` to override this behavior.

This command only updates `package.json` files, dependency ranges, and supported lockfiles, not changelogs or consumed change files. It also does **not** commit/push the repair or publish packages. See the [failure recovery guide](../../guides/publish-recovery) for full instructions.

### Options

In addition to the options below, certain [common options](./) also apply.

Most options can also be specified in the [configuration file](../configuration), which is generally preferable as it's easier to read and maintain.

<!-- prettier-ignore -->
| Option | Default | Description |
| ------ | ------- | ----------- |
| `--force` | `false` | Skip the version comparison and use the version from the registry as-is. |
| `--registry`, `-r` | as configured for npm | npm registry for fetching package versions (required if you've explicitly [configured authentication](../../guides/publishing#npm-authentication) for beachball) |
| `--tag` , `-t` | repo/package `tag` or `defaultNpmTag`, otherwise `'latest'` | Sync with the version this npm dist-tag points to. |
