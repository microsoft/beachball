---
tags:
  - overview
category: doc
---

# AI integration

Normally, Beachball uses an interactive CLI prompt for [generating change files](./change-files). Since this doesn't work for AI agents, we provide a **change file skill** that guides AI agents through creating change files. The skill should be used automatically when you ask to generate a change file.

Note that an agent-created change file still needs the same `type` and `description` review as a manually generated one.

## Installation

Choose either the plugin or the standalone skill; you don't need both.

### Plugin (recommended)

The `beachball` plugin packages the change file skill using the [Agent Plugins](https://agent-plugins.org/) format. To [install it in GitHub Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/plugins-finding-installing#install-plugins), register the Beachball marketplace and install the plugin:

```sh
copilot plugin marketplace add microsoft/beachball
copilot plugin install beachball@beachball
```

To update:

```sh
copilot plugin marketplace update beachball
copilot plugin update beachball
```

For other clients that support Agent Plugins, use their plugin installation flow with `microsoft/beachball` as the marketplace repository and `beachball` as the plugin name. If your client doesn't support this plugin format, install the standalone skill instead.

#### Recommend the plugin in consuming repositories

For repositories that use Beachball, we recommend committing `.github/copilot/settings.json` to help contributors discover and use the plugin (see [workspace plugin recommendations](https://code.visualstudio.com/docs/agent-customization/agent-plugins#workspace-plugin-recommendations) for more details):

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

### GitHub CLI

As a fallback, install just the skill using the [Agent Skills](https://agentskills.io/) format supported by the GitHub CLI:

```sh
gh skill install microsoft/beachball beachball-change-file
```

This installs the standalone skill for any compatible AI agent (GitHub Copilot, Claude Code, etc.).

If you want to pin the version, use tags of the format `skill_vX.Y.Z`, e.g.:

```sh
gh skill install microsoft/beachball beachball-change-file --pin skill_v1.2.3
```

To update:

```sh
gh skill update beachball-change-file
```

### Direct skill link

If you'd like to inspect or manually import the skill, you can view the [SKILL.md](https://github.com/microsoft/beachball/blob/main/skills/beachball-change-file/SKILL.md) file directly.

## How it works

The skill has instructions for checking which packages have changed and generating a change file with the appropriate type and comment based on each package's diffs (respecting settings such as `disallowedChangeTypes`).

The instructions direct the agent to create a change file manually, instead of using the CLI. This is because `beachball change` has the limitation that it can only accept a single `--type` and `--message` (applied to either all changed packages, or specific package(s) via `--package`). Using a single type and message for all packages is not ideal, and the downside of running multiple times with `--package` is that there would be a separate change file created each time.
