# [beachball](https://microsoft.github.io/beachball/) monorepo

the sunniest version bumping tool - see [`packages/beachball`](./packages/beachball) for details

## `main` is currently the development branch for beachball v3 (alpha)

The code for beachball v2 (`latest`) is in the `v2` branch. If you're making a PR with a non-breaking change, it should target the `v2` branch.

Try it out with `beachball@next`, and see the [migration guide](./docs/upgrading-to-v3.md) for more details.

## Other tools in this repo

A few other dependency-management-related tools are also hosted in this repo for easier maintenance.

### [`beachball-change-file` skill](./skills/beachball-change-file/SKILL.md)

AI agents can't use interactive prompts, so this skill walks them through generating a change file. Install it through the `beachball` agent plugin or as a standalone skill. See [AI integration docs](https://microsoft.github.io/beachball/guides/ai-integration) for details.

### Packages

- [`proper-changelog`](./packages/proper-changelog) - reads GitHub releases and generates a single markdown changelog for easy reading
- [`p-graph`](./packages/p-graph) - promise graph used by beachball
- [`@microsoft/esrp-npm-release`](./packages/esrp-npm-release) - for Microsoft teams using ESRP Release

### GitHub actions

- [`microsoft/beachball/actions/check-for-modified-files`](./actions/check-for-modified-files) - checks for modified files in a PR and fails if any are found
- [`microsoft/beachball/actions/install-beachball`](./actions/install-beachball) - install the correct version of beachball for a standalone "check change files" workflow
- [`microsoft/beachball/actions/should-release`](./actions/should-release) - determines whether a release workflow run is needed based on presence of change files or other files

### [Yarn plugins](./yarn-plugins)

- [`yarn-plugin-engines`](./yarn-plugins/engines) - restore yarn v1 behavior of enforcing `engines.node` on install (based on repo-root `engines.node`)
- [`yarn-plugin-npmrc`](./yarn-plugins/npmrc) - restore yarn v1 behavior of reading registry authentication settings from `.npmrc`

### [Renovate presets](./renovate)

These [Renovate](https://www.mend.io/renovate/) presets support Beachball change-file generation, related-package grouping, update scheduling, compatibility constraints, and custom GitHub Actions version tags.

### Internal tooling and documentation

- [`@microsoft/beachball-scripts`](./scripts) - shared build, lint, test, and bundling scripts and configuration
- [`@microsoft/beachball-test-utilities`](./packages/test-utilities) - shared test helpers, including a local npm registry for integration tests
- [Documentation site](./docs) - VuePress documentation for beachball, with a separate dependency install

## Contributing

This project welcomes contributions and suggestions. Most contributions require you to agree to a
Contributor License Agreement (CLA) declaring that you have the right to, and actually do, grant us
the rights to use your contribution. For details, visit https://cla.microsoft.com.

When you submit a pull request, a CLA-bot will automatically determine whether you need to provide
a CLA and decorate the PR appropriately (e.g., label, comment). Simply follow the instructions
provided by the bot. You will only need to do this once across all repos using our CLA.

This project has adopted the [Microsoft Open Source Code of Conduct](https://opensource.microsoft.com/codeofconduct/).
For more information see the [Code of Conduct FAQ](https://opensource.microsoft.com/codeofconduct/faq/) or
contact [opencode@microsoft.com](mailto:opencode@microsoft.com) with any additional questions or comments.
