---
tags:
  - overview
category: doc
---

# AI integration

Beachball provides an AI skill for creating change files. It can be installed through the `beachball` plugin or as a standalone skill.

## Available skills

- [**`beachball-change-file`**](#beachball-change-file) guides AI agents through [generating change files](./change-files) without interactive CLI prompts. It should be used automatically when you ask to generate a change file. An agent-created change file still needs the same `type` and `description` review as a manually generated one.

## Installation

Choose either the plugin or the standalone skill; you don't need both.

### Plugin (recommended)

The `beachball` plugin packages skills using the [Agent Plugins](https://agent-plugins.org/) format. To [install it in GitHub Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/plugins-finding-installing#install-plugins), register the Beachball marketplace and install the plugin:

```sh
copilot plugin marketplace add microsoft/beachball
copilot plugin install beachball@beachball
```

To update:

```sh
copilot plugin marketplace update beachball
copilot plugin update beachball
```

For other clients that support Agent Plugins, use their plugin installation flow with `microsoft/beachball` as the marketplace repository and `beachball` as the plugin name.

#### Recommend the plugin in consuming repositories

For repositories that use Beachball, we recommend committing `.github/copilot/settings.json` with the following configuration:

```json
{
  "extraKnownMarketplaces": {
    "beachball": {
      "source": {
        "source": "github",
        "repo": "microsoft/beachball"
      }
    }
  },
  "enabledPlugins": {
    "beachball@beachball": true
  }
}
```

Depending on the harness, this may either show a plugin recommendation notification, or automatically enable the plugin for the workspace, subject to enterprise-managed settings. See [workspace plugin recommendations](https://code.visualstudio.com/docs/agent-customization/agent-plugins#workspace-plugin-recommendations) for more details.

### GitHub CLI

As a fallback, install just the skill using the [Agent Skills](https://agentskills.io/) format supported by the GitHub CLI:

```sh
gh skill install microsoft/beachball beachball-change-file
```

This installs the standalone skill for any compatible AI agent (GitHub Copilot, Claude Code, etc.).

If you want to pin the version, use tags of the format `beachball-skills_vX.Y.Z`, e.g.:

```sh
gh skill install microsoft/beachball beachball-change-file --pin beachball-skills_v1.2.3
```

To update:

```sh
gh skill update beachball-change-file
```

## `beachball-change-file`

The [`/beachball-change-file` skill](https://github.com/microsoft/beachball/blob/main/skills/beachball-change-file/SKILL.md) has instructions for checking which packages have changed and generating a change file with the appropriate type and comment based on each package's diffs (respecting settings such as `disallowedChangeTypes`).

The instructions direct the agent to create a change file manually, instead of using the CLI. This is because `beachball change` has the limitation that it can only accept a single `--type` and `--message` (applied to either all changed packages, or specific package(s) via `--package`). Using a single type and message for all packages is not ideal, and the downside of running multiple times with `--package` is that there would be a separate change file created each time.
