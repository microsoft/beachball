---
tags:
  - overview
category: doc
---

# Getting started

## Why Beachball?

The JavaScript ecosystem moves fast. One reason that this ecosystem is so vibrant and agile is its ability to share code via npm packages. Developers publishing npm packages have to keep track of what's changed in their code to determine how to bump versions, then make sure the versions in their git repo stay in sync with the npm registry...what a hassle!

`beachball` helps streamline this process. As developers make PRs, it helps track the types and details of changes being made. Then when it's time to publish a new version, `beachball` automates publishing version bumps to npm, generating changelogs, and syncing changes back to the git repo.

## Beachball workflow

`beachball` fits into your workflow without any extra configuration (by default).

For the workflow, a ~~picture~~ diagram is worth a thousand words, so here it is:

```mermaid
graph TB
  setup(Project Setup)
  innerloop(Inner Loop)
  pr(Pull Request)
  publish(Publish)
  changelog[changelog.md]
  git[git repo]
  npm[npm registry]

  setup --> innerloop
  innerloop -- beachball change --> pr
  pr -- beachball publish --> publish

  publish --> changelog
  publish --> git
  publish --> npm

  subgraph " "
    changelog
    git
    npm
  end
```

**Inner loop:** As a contributor, when you've made some commits to your branch, run [`beachball change`](../cli/change) to generate change files describing the impact of your changes.

**Pull request:** The PR build runs [`beachball check`](../cli/check) to verify change files are included. Your colleagues can review the change file description and type, and easily propose changes if needed. The PR with change files then gets merged to the target branch (e.g. `main`).

**Publish:** When it's time to release, a maintainer runs [`beachball publish`](../cli/publish), usually [through a continuous integration (CI) system](../concepts/ci-integration). Beachball combines the pending change files to calculate package versions, generates changelogs, publishes packages to npm, and pushes the file updates and version tags to git.

## From change files to a release

A change file records the intent of a change, not a version number or a separate release. The final versions are calculated at release time from the pending change files, package dependencies, and repository configuration.

For example, consider a monorepo with two public packages, both currently at `1.0.0`:

- `foo-colors` provides a color palette.
- `foo-button` depends on `foo-colors`, using the exact dependency version `1.0.0`.

This example uses the default dependent bumping behavior and no version groups.

### Record changes across pull requests

Two contributors independently change `foo-colors` and include these [change files](../concepts/change-files) in their PRs:

| Pull request  | Package      | Change type | Description                   |
| ------------- | ------------ | ----------- | ----------------------------- |
| Add a feature | `foo-colors` | `minor`     | Add a high-contrast palette   |
| Fix a bug     | `foo-colors` | `patch`     | Correct the muted label color |

The PR build checks that the change files are present, and reviewers verify their descriptions and [change types](../concepts/change-types). After both PRs merge, the change files remain in the repository's `change/` folder until release. Creating and merging them does not itself bump the package versions or publish anything.

### Calculate the package versions

When a maintainer runs a release (`beachball publish`), Beachball combines the pending changes for each package. Here, `minor` takes precedence over `patch`, so `foo-colors` gets one minor bump, not a separate bump for each PR.

Beachball also updates `foo-button`'s dependency on `foo-colors` and, by default, gives the dependent package a patch bump even though it has no direct changes or change file of its own.

| Package      | Before release | Why it changes                                       | Release version |
| ------------ | -------------- | ---------------------------------------------------- | --------------- |
| `foo-colors` | `1.0.0`        | The combined change type is `minor`                  | `1.1.0`         |
| `foo-button` | `1.0.0`        | Its dependency on `foo-colors` is updated to `1.1.0` | `1.0.1`         |

The release therefore includes more packages than the contributors directly changed. [Dependent bumping](../concepts/bump-algorithm#dependent-version-bumping) and [version groups](../concepts/groups#version-groups) explain how dependencies and repository policies can expand the set of packages being bumped.

### Publish the release artifacts

With default settings, a successful `beachball publish` produces updates in two places:

<!-- prettier-ignore -->
| Destination | Result in this example |
| ----------- | ---------------------- |
| npm registry | Published packages `foo-colors@1.1.0` and `foo-button@1.0.1`, with `foo-button` depending on `foo-colors@1.1.0` |
| Git repository | Updated package versions and dependency versions in `package.json`, generated `CHANGELOG.md` files, and deletion of the consumed change files, committed and pushed along with version tags |

Both recorded descriptions for `foo-colors` become changelog entries for its `1.1.0` release. Change files are temporary release inputs; changelogs preserve the released changes for package consumers. New PRs then add change files for the next release.

The `publish` command includes version bumping, so maintainers don't need to run `bump` first. Publishing to npm and updating git happen in separate phases; see the [publish algorithm](../cli/publish#publish-algorithm) for the execution details.

## Next steps

- **Package contributors:** [Learn more about change files](../concepts/change-files).
- **Repository maintainers:** [Install `beachball`](./installation) and configure the repository scripts.
- **Release maintainers:** [Set up CI integration](../concepts/ci-integration) for publishing and pushing updates back to git.
