# Beachball AI skills

This folder contains skills distributed through the `beachball` agent plugin or installed individually as standalone skills. See the [AI integration docs](https://microsoft.github.io/beachball/guides/ai-integration) for installation and usage.

- [`beachball-change-file`](./beachball-change-file/SKILL.md): create and validate change files.

The [root `plugin.json`](../plugin.json) defines the Agent Plugins package and discovers skills from this directory. The [marketplace catalog](../.github/plugin/marketplace.json) exposes that package as `beachball@beachball`. Plugin and standalone installations use the same skill files; keep their paths stable for existing installations and direct links.

As a hack to allow Beachball to manage changes/versions/tags without including `package.json` (and `CHANGELOG.md`) in the skill itself, there's a fake `package.json` in this directory. The skills share a version and `beachball-skills_vX.Y.Z` git tag. The root `beachball.release.mts` hooks handle updating the skill files when the version is bumped.
