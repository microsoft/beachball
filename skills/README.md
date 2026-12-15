# `/beachball-change-file` skill

This folder contains the `/beachball-change-file` skill, distributed through the `beachball` agent plugin or installed as a standalone skill. See the [AI integration docs](https://microsoft.github.io/beachball/guides/ai-integration) for installation and usage.

The [root `plugin.json`](../plugin.json) defines the Agent Plugins package and discovers skills from this directory. The [marketplace catalog](../.github/plugin/marketplace.json) exposes that package as `beachball@beachball`. Both installation methods use the same `beachball-change-file/SKILL.md`; keep its path stable for existing standalone installations and direct links.

As a hack to allow Beachball to manage changes/versions/tags without including `package.json` (and `CHANGELOG.md`) in the skill itself, there's a fake `package.json` in this directory. This will work as long as there's only one skill in the repo. The root `beachball.release.mts` hooks handle updating the skill file when the version is bumped.
