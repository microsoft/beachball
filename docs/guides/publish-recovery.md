---
tags:
  - publish
category: doc
---

# Publish failure recovery

Beachball's [publish algorithm](../concepts/publish-algorithm) is designed to be resilient against common intermittent issues, but sometimes publishing will still fail. This guide walks through the recovery process.

## Determine the root cause

Start by checking the publish run logs to determine the root cause of the issue.

The most common cause is **authentication issues**: credentials weren't passed correctly, have expired, or don't have the required permissions. (Note that `E404` from npm typically indicates a _permission issue or expired token_.) Before following the package version recovery steps, check whether there was an auth issue; if so, see the [npm authentication](./publishing#npm-authentication) and [git authentication](./publishing#git-authentication) guides for help.

The other common causes are **merge conflicts** in busy repos, or **intermittent network issues**. Beachball attempts to handle these internally, but it might not always succeed. Recovery steps are the same as for an auth failure.

## Fix package versions

After addressing the root cause, you may also need to fix package versions if publishing partially succeeded. Depending on which step failed, there are a couple common recovery options:

- **Nothing published or pushed**: Just start another publish run.
- **npm publish partially succeeded**: The easiest recovery path is to [sync and publish again](#sync-and-publish-again) (this safe for reasons explained in the note below). The only downside is having multiple new package versions in quick succession.
- **npm publish succeeded but git push failed**: If all packages were published to npm, you can either [manually bump git versions](#manually-bump-git-versions) or [sync and publish again](#sync-and-publish-again).

:::tip
An important feature of Beachball is that it **publishes packages in order**: dependencies are published _before_ the packages that depend on them, so a newly-published package will _never_ reference another in-repo package version that hasn't been published yet. So it's not strictly necessary to deprecate or unpublish anything if npm publishing partially succeeded.
:::

### Sync and publish again

This works regardless of whether npm publishing failed partway through, or npm finished but the git push failed.

1. Start from a clean checkout of the target branch, with the previous change files still present.
2. Run [`beachball sync`](../reference/cli/sync) with the same registry, scope, and (optional) npm dist-tag as the failed release.
3. Review and commit the resulting `package.json` and lockfile changes. Leave the change files in place. (If needed to satisfy PR validation requirements, you could create `none` change files for each package.)
4. Run your normal publish process. Beachball will bump versions again using the remaining change files and publish the new versions.

The downside is that packages already published in the failed run get another version with the same or similar content. (Once an npm package version has been published, you can't reuse that version number even after unpublishing.)

#### What `sync` does

[`beachball sync`](../reference/cli/sync) reads versions from the registry (optionally for a given npm dist-tag), then updates local package versions, in-repo dependency ranges, and supported lockfiles. By default, it only moves local versions forward. With `--force`, it can also replace a newer local version with an older registry version, so check the difference before using it.

`sync` **does not** publish packages, update changelogs, remove change files, create tags, or commit and push changes. The fresh publish run handles those steps for the new release; it doesn't restore changelogs or tags for versions from the failed run. `sync` also can't recover versions for packages that weren't published, such as those with `shouldPublish: false`.

### Manually bump git versions

If every package was published successfully, you can instead run [`beachball bump`](../reference/cli/bump) locally and commit the results. This avoids publishing extra versions.

1. Start from a clean checkout from the **same commit** used by the failed release, before its version bumps.
   - Using the same commit (not the latest commit) ensures that the version bumps and changelogs match what was actually published.
   - Don't run `sync` first: you want to reproduce the published versions, not bump past them.
2. Run `beachball bump` with the same versioning options as the failed release. This updates versions, dependency ranges, lockfiles, and changelogs, and removes the consumed change files.
3. Check that the resulting versions match what was published to npm, then commit the changes. You can submit them through a PR, either with `none` change files or overriding the change file check for that PR.

The disadvantage is that `beachball bump` doesn't create or update git tags (tags must be manually created if you need them).
