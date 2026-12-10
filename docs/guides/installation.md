---
tags:
  - overview
category: doc
---

# Installation and setup

Beachball requires **Node.js 22 or newer** and a Git repository. The repository may either have a single package, or be a monorepo with multiple packages using a workspace manager such as `npm`, `yarn`, or `pnpm`.

## CLI setup

The primary way to use `beachball` is by installing it as a `devDependency` and configuring wrapper scripts. (You can also run `beachball` via `npx`.)

:::note
In a monorepo, `beachball` should be installed at and run from the repo root only.
:::

### Automatic setup

`npx beachball init` adds Beachball and wrapper scripts to `package.json`, using the latest version of `beachball`. (Run your package manager's install command afterward.)

:::warning
While `latest` points to v2, this sets up v2, not v3. Running `npx beachball@next init` does not change which version `init` adds. For v3, use the manual setup below.
:::

### Manual setup

While v3 is in prerelease, install from the `next` tag and save an **exact version**. These commands resolve the current prerelease and pin it in `devDependencies`:

```bash
npm install --save-dev --save-exact beachball@next
```

or for yarn users:

```bash
yarn add --dev --exact beachball@next
```

If you're upgrading an existing v2 setup, also follow the [migration guide](../upgrading-to-v3).

<!-- To get started, install `beachball` as a `devDependency`:

```bash
npm install -D beachball
```

or for yarn users:

```bash
yarn add -D beachball
``` -->

After that, add some scripts to call `beachball` commands:

```json
{
  "scripts": {
    "change": "beachball change",
    "checkchange": "beachball check",
    "release": "beachball publish"
  }
}
```

You should also ensure that a [`repository`](https://docs.npmjs.com/cli/v9/configuring-npm/package-json#repository) URL is set in your repo root `package.json` to help `beachball` figure out which remote to compare against when determining changes. For example:

```json
{
  "repository": {
    "type": "git",
    "url": "https://github.com/your-org-name/your-repo-name.git"
  }
}
```

## Local development workflow

After the setup above is committed, you're ready to make your first change.

1. Create a feature branch, make a change to a published package, and commit it.
1. Run `npm run change` or `yarn change` from the repository root.
1. Choose a change type, such as `patch` for a bug fix, and enter a description for package consumers.
1. Review the generated file under `change/`. By default, Beachball also commits it. The file includes fields like these:

```json
{
  "packageName": "my-package",
  "type": "patch",
  "comment": "Fix the disabled button state"
}
```

Optionally, to verify that the required change files are present, you can run `npm run checkchange` or `yarn checkchange`.

Include the code and change file commits in your PR. See [change file generation](./change-files) for the full workflow, including non-interactive commands.

No custom config is required for the basic workflow, but Beachball is [highly configurable](../reference/configuration) for the needs of more complex repos.

## CI integration

There are two parts to CI integration with `beachball`:

1. [Add a PR build step](./pr-validation) to call `beachball check` to validate that change files are included.
2. [Add a release build step](./publishing) to call `beachball publish` to publish to npm and push back to git.
