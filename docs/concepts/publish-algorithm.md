---
tags:
  - publish
category: doc
---

# Publish algorithm

The [`publish`](../reference/cli/publish) command is designed to run steps in an order that minimizes the chances of mid-publish failure by doing validation upfront. It's also uniquely designed for the needs of a very large, high-traffic repo which will be slow to publish and is very likely to have additional PRs merged while publishing runs.

Beachball was historically designed with the assumption that a **single** `beachball publish` run is responsible for bumping versions locally, publishing to npm, and pushing directly back to git (overriding branch policies). It's possible to split this workflow into separate steps, but doing so requires careful handling of version consistency and merge conflicts.

`beachball publish` performs the following steps:

1. Validate that options and change files are valid
2. Bump and publish to npm (unless disabled):
   1. [Bump the package versions locally](./bump-algorithm)
   2. Generate the changelog files (unless disabled)
   3. Delete change files locally (unless disabled)
   4. Validate that the package versions to be published don't already exist in the registry and don't depend on any private packages
   5. Publish packages to npm in topological order based on the dependency graph (so if there's a failure partway through, a published package won't reference unpublished versions)
3. Bump and push to git (unless bumping or pushing is disabled):
   1. Revert any previous changes (from the publish step)
   2. Merge the latest changes from the remote branch to avoid merge conflicts (unless fetching is disabled)
   3. Bump the versions locally (same process as before)
   4. Generate the changelog files (unless disabled)
   5. Delete change files locally (unless disabled)
   6. Commit the changes
   7. Create git tags for new package versions (unless disabled)
   8. Push the changes and tags

It might be surprising that `beachball publish` does so many steps, especially the step about reverting changes! In most version bumping systems that automate syncing the git repo and npm registry, they assume that the source code is still fresh once it's time to push changes back to the git repository. This is rarely the case for large repos with many developers. So, `beachball` fetches the latest changes before pushing back to the target branch to avoid merge conflicts.
