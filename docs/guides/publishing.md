---
tags:
  - overview
  - ci
category: doc
---

# Publishing packages

There are two parts to CI integration with `beachball`:

1. [Add a PR build step](./pr-validation) to call `beachball check` to validate that change files are included with each PR.
2. Add a release build step to call `beachball publish` to publish to npm and push back to git (this page).

To automate the bumping of package versions based on change files, you'll need to configure your release workflow/pipeline so that `beachball publish` has write access to the git repo and npm registry. The exact steps will vary between CI systems, but general concepts as well as steps for some common setups are outlined below.

Also see the [publish algorithm](../concepts/publish-algorithm) for full steps performed by the `publish` command, and the [failure recovery guide](./publish-recovery) in case something goes wrong.

:::note
Beachball was historically designed with the assumption that a **single** `beachball publish` run is responsible for bumping versions locally, publishing to npm, and pushing directly back to git (overriding branch policies). It's possible to split this workflow into separate steps, but this page currently covers the traditional workflow.
:::

## Setting options for publishing

:::tip
⚠️ **Beachball v3 respects `.npmrc`**, so in many cases it's no longer necessary to manually provide `registry` or a token. (Exception due to unfinished features as of writing: if `BEACHBALL_NPM_TOKEN` or `--token` is set, you must explicitly set `registry`.)
:::

Most [`beachball publish` options](../reference/cli/publish#options) such as `--access` and `--registry` can be set in the [`beachball` config](../reference/configuration) if they don't interfere with other commands. As of v3, `commitMessage` can also be used to customize `--message` for publish. For example:

```js
/** @type {Partial<import('beachball').RepoOptions>} */
const config = {
  // this should almost always be set
  access: 'public',
  // if you want to customize the commit message
  commitMessage: (options, packageInfos, bumpInfo) => {
    return options.command === 'publish' ? 'Bump package versions' : undefined;
  },
  // ... other options ...
};
module.exports = config;
```

If you need to set CLI options that are specific to publishing, it's recommended to use a `package.json` script wrapping `beachball publish`.

**Providing the npm token (`--token` or `-n`) on the command line is not recommended.** See [npm authentication](#npm-authentication) below for alternatives.

## Authentication

In the most common workflow, `beachball publish` requires authenticating with:

- [`npm` to publish packages](#npm-authentication)
- [`git` to push changes](#git-authentication) (version bumps, changelog updates, change file cleanup) back to the target branch

If using personal access tokens for authentication, they should have the minimum necessary permissions and be [stored as secrets](#storing-secrets) that are only available to release builds.

### npm authentication

To authenticate with an npm registry, you can use trusted publishing, a directly-provided token, or credentials stored in your `.npmrc` file.

:::tip
⚠️ **Beachball v3 respects `.npmrc`**, so in many cases it's no longer necessary to manually provide `registry` or a token. (Exception due to unfinished features as of writing: if `BEACHBALL_NPM_TOKEN` or `--token` is set, you must explicitly set `registry`.)
:::

#### Trusted publishing (preferred)

If publishing to the public npm registry (`registry.npmjs.org`) from GitHub Actions or another supported CI platform, you should [configure trusted publishing](https://docs.npmjs.com/trusted-publishers) instead of using a token.

Azure DevOps doesn't support trusted publishing as of June 2026, so in that case you'll need to [use a token](#token-based-authentication).

#### Token-based authentication

If publishing to the public npm registry (`registry.npmjs.org`) from Azure DevOps or another CI platform that doesn't support trusted publishing, [create a granular access token](https://docs.npmjs.com/creating-and-viewing-access-tokens) with write access to **only** the relevant package(s) and/or scope(s), and [store it as a secret](#storing-secrets).

Token authentication can potentially also be used for publishing to private registries, but setup details will vary.

To pass an npm token to `beachball publish`, do one of the following:

- Set the `BEACHBALL_NPM_TOKEN` environment variable while running `beachball publish` (`NPM_TOKEN` is also respected)
- Manually set the token in [`.npmrc`](https://docs.npmjs.com/cli/v11/configuring-npm/npmrc#auth-related-configuration)
- Old way (not recommended): use `--token <token>` on the command line

**Temporarily, you must also set `registry` if explicitly providing a token.** (This will be picked up from `.npmrc` in the Beachball v3 official release.)

#### Other approaches

For Azure DevOps repos publishing to a private registry, the most common approach is to run the `npmAuthenticate` task prior to `beachball publish` (which will pick up that credential automatically). Alternatively, you can pass a token using one of the approaches described in the previous section.

If manually running `beachball publish` locally, you can run `npm login` beforehand, and `beachball` will use those credentials.

### git authentication

By default, `beachball publish` pushes changes (version bumps, changelog updates, change file cleanup) back to `main`/`master` or the configured `branch` option. Since this branch should be protected, some extra configuration is needed to provide a token with permission to bypass branch policies.

#### GitHub repos

The [built-in `GITHUB_TOKEN`](https://docs.github.com/en/actions/security-guides/automatic-token-authentication) can't be given permission to bypass branch protection rules, so you'll need to manually create a token using one of the following approaches:

- Traditional approach: use a [**fine-grained personal access token**](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens#creating-a-fine-grained-personal-access-token) (PAT) with write permissions for **only** the specific repo, and store it [as a secret](#storing-secrets).
  - The user creating the token must have admin access or permission to bypass branch protection rules.
  - Variant: create a fine-grained PAT with a "machine user" account. Create a new account with an alternate email or [subaddress](https://en.wikipedia.org/wiki/Email_address#Subaddressing) (`+` address), give it contributor permissions to only this repo, and give it permission to bypass rules.
- New: use a **GitHub app installation token**. For this purpose, an "app" is essentially just an _identity with permissions_; you don't need to define any logic or endpoints. Create a GitHub app, install it in your repo, and give it permission to bypass policies, then use the [`beachball-auth-helper` CLI](../reference/auth-helper) to create a token.

After creating a GitHub token, it can be passed through to `beachball publish` via the `BEACHBALL_GIT_TOKEN` environment variable. For example:

```yml
- name: Publish packages
  run: npx beachball publish
  env:
    BEACHBALL_GIT_TOKEN: ${{ secrets.BEACHBALL_GIT_TOKEN }}
```

(Using `BEACHBALL_GIT_TOKEN` is preferred over the old approach of setting the remote URL since it reduces potential for exposure of credentials. The token is passed to git processes via git config environment variables, and any conflicting `extraheader` config is automatically overridden.)

#### Azure DevOps or other repos

For Azure DevOps repos publishing to a private registry, there are other possible approaches (such as using a service account with credentials stored in a key vault) which are not currently covered by these docs.

If the authentication approach uses a token, it can be passed to `beachball publish` via the `BEACHBALL_GIT_TOKEN` environment variable, similar to the GitHub example above.

### Storing secrets

<h4 id="secrets-github-actions">GitHub Actions</h4>

To restrict secret access to appropriate branches, use an **[environment](https://docs.github.com/en/actions/deployment/targeting-different-environments/using-environments-for-deployment)**. (That doc link focuses on cloud deployments or resources, but environments can also be used only for secret storage.)

1. [Create an environment](https://docs.github.com/en/actions/deployment/targeting-different-environments/using-environments-for-deployment#creating-an-environment) (example below uses the name `release`).
2. Restrict [deployment branches](https://docs.github.com/en/actions/deployment/targeting-different-environments/using-environments-for-deployment#deployment-branches) to "Selected branches" and add a rule to allow only your release branch(es) (e.g. `main`/`master`).
3. [Add the relevant secrets](https://docs.github.com/en/actions/security-guides/encrypted-secrets#creating-encrypted-secrets-for-an-environment).
4. To [use the environment](https://docs.github.com/en/actions/deployment/targeting-different-environments/using-environments-for-deployment#using-an-environment), add a key `environment: your-env-name` in your release workflow job. (Full example below.)

<h4 id="secrets-azure-pipelines">Azure Pipelines</h4>

There are a couple of options here:

- Use [secret variables in your release pipeline](https://learn.microsoft.com/en-us/azure/devops/pipelines/process/variables?view=azure-devops&tabs=yaml%2Cbatch#secret-variables).
- Use [secrets in a variable group](https://learn.microsoft.com/en-us/azure/devops/pipelines/library/variable-groups?view=azure-devops&tabs=classic), which can optionally be linked to a key vault. Ensure that this variable group is only accessible to your release pipeline.

## Publishing

The exact publishing setup will vary depending on your CI setup, but the overall steps are as follows:

1. If possible, ensure that only one release can be run at a time.
1. Check out the release branch, install dependencies, build, and run any validation steps.
1. Ensure the git user name and email are set, or git will reject the commit. Somewhere in your pipeline:
   ```bash
   git config user.name "someone"
   git config user.email "someone@example.com"
   ```
1. Set up git authentication [using a token](#git-authentication), SSH keys, or some other non-interactive method.
1. [Set up npm authentication](#npm-authentication) and choose the registry and npm dist-tag.
1. Run `beachball publish` and verify that both npm publication and git updates completed.

### GitHub repo + GitHub Actions

Here's a sample setup for publishing from a GitHub repo using GitHub actions. The environment, secret, and script names can be modified as you prefer.

This sample assumes the following:

- An environment called `release` (set up [as described above](#storing-secrets))
- In the `release` environment, a `BEACHBALL_GIT_TOKEN` secret storing a fine-grained personal access token with write access ([as described above](#github-repos))
- [Trusted publishing](https://docs.npmjs.com/trusted-publishers) is enabled for the package(s), linked to this workflow, and given access to the `release` environment.

```yml
# Publishing on manual trigger only is recommended
on:
  workflow_dispatch:

# Allow only one release per branch at a time without canceling an in-progress release
concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}

jobs:
  publish:
    runs-on: ubuntu-latest
    environment: release
    permissions:
      # Required for trusted publishing
      id-token: write
    steps:
      - name: Check out code
        uses: actions/checkout@v6

      # ... Other steps to prepare for publishing (install, build, test, etc) ...

      - name: Publish
        run: |
          git config user.name "someone"
          git config user.email "someone@example.com"
          npx beachball publish
        env:
          # No npm token needed with trusted publishing
          BEACHBALL_GIT_TOKEN: ${{ secrets.BEACHBALL_GIT_TOKEN }}
```

### GitHub repo + Azure Pipelines

Here's a sample setup for publishing from a GitHub repo using Azure Pipelines. The environment, secret, and script names can be modified as you prefer.

This sample assumes the following:

- A variable group called `Release secrets` (set up [as described above](#secrets-azure-pipelines)) with the following secrets:
  - `BEACHBALL_NPM_TOKEN`: An npm token with write access to the package(s) and/or scope(s), such as a [fine-grained token for public npm](#token-based-authentication)
  - `BEACHBALL_GIT_TOKEN`: A GitHub fine-grained personal access token with write access ([as described above](#github-repos)).
    - Alternatively, this could be an app installation token configured in an earlier step rather than stored in the key vault.
- Recommended: Configure an [exclusive lock check](https://learn.microsoft.com/en-us/azure/devops/pipelines/process/approvals?view=azure-devops#exclusive-lock) on a resource to prevent overlapping releases.
  - If you're using a variable group like `Release secrets`, add the lock under **Approvals and checks** in Azure DevOps.
  - If multiple pipelines need to use the same variable group, you could use an alternative approach, such as configuring an empty environment for each pipeline and adding the lock to that.

```yml
# Publishing on manual trigger only is recommended
pr: none
trigger: none

# ONLY if you've configured the exclusive lock check on the variable group (or another resource),
# this setting prevents concurrent release runs
lockBehavior: sequential

# This group should only be accessible to the release pipeline
variables:
  - group: Release secrets

steps:
  # ... Other steps to set up repo and prepare for publishing (install, build, test, etc) ...

  - script: |
      git config user.name "someone"
      git config user.email "someone@example.com"
      npx beachball publish
    name: Publish
    env:
      BEACHBALL_GIT_TOKEN: $(BEACHBALL_GIT_TOKEN)
      BEACHBALL_NPM_TOKEN: $(BEACHBALL_NPM_TOKEN)
```

### Azure Repos + Azure Pipelines

This should be very similar to the GitHub version, aside from possibly the authentication method. You could potentially use personal access tokens for git and npm feed authentication (similar to above), or other methods are available which aren't currently covered here.

If you're publishing to a private Azure Artifacts npm feed, be sure to set `registry` in the `beachball` config [as described above](#setting-options-for-publishing).
