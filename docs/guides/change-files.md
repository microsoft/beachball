---
tags:
  - overview
category: doc
---

# Change file generation

Beachball records release information in JSON **change files**, rather than deriving it from commit messages like [`semantic-release`](https://www.npmjs.com/package/semantic-release). Each change file entry specifies a **package name**, **semver change type**, and **changelog description**. During publishing, Beachball uses these files to [calculate package versions](../concepts/bump-algorithm) and generate changelogs.

Change files are stored in the repository's `change/` folder by default. They appear in PR diffs, so the change type and description can be reviewed and edited without rewriting commit history.

## Generating a change file

:::tip
**AI agents** should use the [`/beachball-change-file` skill](./ai-integration) instead of directly running the commands outlined below.
:::

Commit or stage all changes, then run [`beachball change`](../reference/cli/change) to interactively generate a change file. (In a monorepo, run it from the repo root.)

Assuming you've defined the `change` wrapper script suggested on the [installation page](./installation), run one of the following commands:

```bash
# for npm
$ npm run change
# for yarn
$ yarn change
```

If you don't already have the required change file(s) in this branch, Beachball prompts for a type and description. In a monorepo, it asks for each changed package that needs a change file.

1. Choose a **change type** (version bump type) based on the impact of your changes. See [change types](../concepts/change-types) for guidance. If the change doesn't affect the published package (for example, you only updated code comments), choose `none`.
   ```text
   Please describe the changes for: my-amazing-app
   ? Change type › - Use arrow-keys. Return to submit.
   ❯ Patch - bug fixes; no backwards incompatible changes.
     Minor - small feature; backwards compatible changes.
     None - this change does not affect the published package in any way.
     Major - major feature; breaking changes.
   ```
2. Enter a **description** for the changelog. Choose a recent commit message or write a custom description, focusing on the impact of your changes for package consumers.
   ```text
   Please describe the changes for: my-amazing-app
   ? Describe changes (type or choose one) ›
   Upgrading React to 16.8.x to use hooks
   ```

By default, Beachball creates and commits a change file under `change/`, similar to this:

```jsonc
{
  "comment": "Upgrading React to 16.8.x to use hooks",
  "type": "minor",
  "packageName": "my-amazing-app",
  // Included by default from `git user.email`
  // (omitted if unavailable or the option `changeFile.includeEmail` is false)
  "email": "me@me.me",
}
```

### Non-interactive generation

If you prefer, you can specify the change type and message on the command line. (In a monorepo, the specified type and message will be used for all changed packages.)

```bash
# for npm
$ npm run change -- --type minor --message "Upgrading React to 16.8.x to use hooks"
# for yarn
$ yarn change --type minor --message "Upgrading React to 16.8.x to use hooks"
```

For package-selection options such as `--package` and `--all`, see the [CLI reference](../reference/cli/change#examples).

## Reviewing a change file

Include the change file in the PR alongside the code. Check that its type matches the effect on consumers and that the description explains the change rather than the implementation steps. You can edit the JSON and commit the correction; there is no need to rewrite the original code commit.

A `none` entry still records that a package's changes were considered. It is not the same as excluding a package or file through `scope`, `private`, or `ignorePatterns`. See [change types](../concepts/change-types#ignoring-files-and-packages) and [bumped package selection](../concepts/bump-algorithm#which-packages-are-affected) for more details.

## Grouped change files

In a monorepo, it's usually recommended to set `groupChanges: true` in your `beachball` config file. This stores the change info for all of a branch's changed packages in a single change file (each entry keeps its own package, type, and description), rather than creating many individual change files.

The `groupChanges` setting **does not** group package version bumps or combine their changelogs; those are separate [grouping policies](../concepts/groups#choosing-a-grouping-policy).

:::note
`groupChanges` won't work in the rare case that your repo has multiple sets of packages which are published separately using different `scope` options.
:::

## Validating change files

Your PR build should include a step that calls `beachball check` to validate that change files are included. See the [PR validation page](./pr-validation) for more details.

(Locally, you can run `beachball change` to verify that appropriate change files already exist, or create them if not.)
