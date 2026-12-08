---
tags:
  - cli
category: doc
---

# `change`

This command generates [change files](../../guides/change-files) for changed packages, prompting for a type and description when needed. By default, it does nothing if no change files are needed or all required files already exist on the branch.

```bash
$ beachball change
```

Unless [configured otherwise](../configuration), change files are written under the root `change/` directory and committed automatically. Use `--no-commit` to stage them instead. (This command does not bump versions, publish packages, or push to git.)

See the [change file generation guide](../../guides/change-files#generating-a-change-file) for the interactive walkthrough.

The command may fetch or deepen git history while comparing the current branch with the target branch.

### Options

Some [common options](./#common-options) including `--branch` and `--scope` also apply for this command. Run `beachball change --help` to see the full list of options.

Most options can also be specified in the [configuration file](../configuration), which is generally preferable as it's easier to read and maintain.

<!-- prettier-ignore -->
| Option | Default | Description |
| ------ | ------- | ----------- |
| `--message`, `-m` | (prompt) | Description for all change files |
| `--type` | (prompt) | Type for all the change files (must be valid for each package) |
| `--package` | (changed packages) | Generate change files for these packages (can be specified multiple times) |
| `--all` | false | Generate change files for all packages, even without detected changes |
| `--dependent-change-type` | `patch` | Use this change type for dependent packages (rarely modified) |
| `--no-commit` | false | Stage the change files rather than committing |

### Examples

Skip the interactive prompt by specifying a message and type for all changed packages:

```bash
beachball change --type patch --message 'some message'
```

Generate change files for specific packages, even if they have no detected changes or already have a change file on this branch. Repeat `--package` for each package. You can also supply `--message` and `--type`, which apply to all selected packages.

```bash
beachball change --package foo --package bar
```

Generate change files for all packages, regardless of detected changes. This is useful when a shared build configuration change affects every package's output. The specified type and message apply to all packages.

```bash
beachball change --all --type patch --message 'update build output settings'
```
