---
title: PR validation
tags:
  - overview
category: doc
---

# PR validation of change files

Your PR build should include a step that calls [`beachball check`](../reference/cli/check) to validate that [change files](./change-files) are included.

Assuming you've defined the `checkchange` wrapper script suggested on the [installation page](./installation), add a step to your PR build as follows.

```yml
# For GitHub Actions:
### With npm:
- run: npm run checkchange
### With yarn:
- run: yarn checkchange

# For Azure Pipelines:
### With npm:
- script: npm run checkchange
### With yarn:
- script: yarn checkchange
```

An alternative if desired is to define a separate required workflow/pipeline which skips the repo's main install step, installs only the repository's pinned Beachball version, and runs `beachball check`. This has the advantage of providing faster validation and not blocking the main PR build (and hiding any later build/test/lint errors) simply for missing change files.

:::warning
While v3 is in prerelease, don't use an unqualified `npx beachball` download for validation (since `latest` still points to v2). Instead, install the pinned version from `package.json`.
:::

To prevent change files from being required for changes that will **never** affect the published package (such as tests, snapshots, or certain config files), use the [`ignorePatterns` option](../reference/configuration#options).

> Note: In the past, it was necessary to check out the repo's whole history for `beachball check` to work properly (such as setting `fetch-depth: 0` in `actions/checkout` for GitHub workflows). This should no longer be needed because if `beachball` detects a shallow clone, it will automatically fetch more history, and exit with an error if the current branch and target branch don't appear to share history.
