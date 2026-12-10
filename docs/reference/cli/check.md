---
tags:
  - cli
category: doc
---

# `check`

Validate configuration and ensure that [change files](../../guides/change-files) exist for detected, eligible package changes. This is typically run as a [PR validation step](../../guides/pr-validation) to ensure all changes are captured and affect version bumps appropriately.

```bash
$ beachball check
```

It does not write release files, commit or push to git, or publish to npm. It may fetch or deepen git history while comparing branches.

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
