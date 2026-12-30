---
tags:
  - cli
category: doc
---

# CLI commands

## Commands

### For contributors

| Command              | Summary                                                |
| -------------------- | ------------------------------------------------------ |
| [`change`](./change) | Generate and commit change files for changed packages. |

### For maintainers

Common commands:

| Command                | Summary                                                                    |
| ---------------------- | -------------------------------------------------------------------------- |
| [`check`](./check)     | Validate configuration and check for required change files.                |
| [`publish`](./publish) | Bump versions, publish packages, and push release updates and tags to git. |

Less-frequently used commands:

| Command                | Summary                                                            |
| ---------------------- | ------------------------------------------------------------------ |
| [`sync`](./sync)       | Update local package versions from an npm dist-tag.                |
| [`bump`](./bump)       | Bump versions and generate changelogs locally, without publishing. |
| [`config`](./config)   | Inspect effective configuration (`get` or `list`).                 |
| [`migrate`](./migrate) | Report configuration changes needed to upgrade from v2 to v3.      |

## Common options

The options below apply to most CLI commands. For the full list of options, run `beachball <command> --help`, or see `CliOptions` [in this file](https://github.com/microsoft/beachball/blob/main/packages/beachball/src/types/BeachballOptions.ts).

**Most options can also be specified in the [configuration file](../configuration)**, which is generally preferable as it's easier to read and maintain.

Boolean/flag options are enabled with `--someflag` or disabled with `--no-someflag`.

<!-- prettier-ignore -->
| Option | Default | Description |
| ------ | ------- | ----------- |
| `--branch`, `-b` | | target branch; see [branch config docs][1] for details |
| `--config`, `-c` | see [config docs][2] | custom beachball config path |
| `--no-fetch` | fetching is enabled | skip fetching from the remote |
| `--change-dir` | `'change'` | name of the directory to store change files |
| `--scope` | | only consider matching package paths (can be specified multiple times); see [config docs][3] |
| `--since` | | Consider change files modified since this git ref. For `change`/`check`, only affects change-file validation; changed package detection still uses `branch`. |
| `--verbose` | | prints additional information to the console |

[1]: ../configuration#specifying-the-target-branch-and-remote
[2]: ../configuration#repository-config
[3]: ../configuration#scoping
