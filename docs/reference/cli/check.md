---
tags:
  - cli
category: doc
---

# `check`

It's recommended to enforce that [change files](../../guides/change-files) are [included with each PR](../../guides/pr-validation). This way, all changes are captured and affect semver appropriately.

To ensure that all changes are captured in change files, simply run:

```bash
$ beachball check
```

This command also checks for misconfigurations that would result in problems when attempting to publish.

### Options

[Common options](./#common-options) also apply for this command. Run `beachball check --help` to see the full list of options.

Most options can also be specified in the [configuration file](../configuration), which is generally preferable as it's easier to read and maintain.

<!-- prettier-ignore -->
| Option | Default | Description |
| ------ | ------- | ----------- |
| `--changehint` | `'Run "beachball change" to create a change file'` | Hint message if the developer forgot to add a change file. |
| `--disallow-deleted-change-files` | `false` | verifies that no change files were deleted between head and target branch |

### Where should `check` be run?

It's recommended to run `beachball check` as a [PR validation step](../../guides/pr-validation).

**We do NOT recommend running as a git hook**: while running `beachball check` as a pre-push hook may seem appealing, it has some downsides: it will substantially slow down running `git push` and could be annoying when pushing work-in-progress changes to remote branches. Our experience with repos enabling this hook is that it will quickly be removed due to developer feedback.
