---
tags:
  - cli
category: doc
---

# `sync`

Synchronizes the local `package.json` version number of each package to the current version (or the given `dist-tag`) in the npm registry. This is useful for helping get a repo back into a valid state after publishing fails partway through.

By default, the local version will only be updated if it's **older** than the version the specified `dist-tag` points to. Use `--force` to override this behavior.

:::warning
This command **only** updates `package.json` files, dependency ranges, and supported lockfiles, not changelogs or consumed change files. It also does **not** commit/push the repair or publish packages. See the [failure recovery guide](../../guides/publish-recovery) for full instructions.
:::

## Options

In addition to the options below, certain [common options](./) also apply. Run `beachball sync --help` to see all current options.

Some options can also be specified in the [configuration file](../configuration), which is generally preferable as it's easier to read and maintain.

<!-- prettier-ignore -->
| Option | Default | Description |
| ------ | ------- | ----------- |
| `--dry-run` | `false` | Report version changes without applying repairs |
| `--check-tags` | `false` | Report missing remote git tags for published versions; requires fetching enabled (does not imply `--dry-run`) |
| `--json` | `false` | Emit a machine-readable report (requires `--dry-run`) |
| `--fetch`, `--no-fetch` | `true` | Enable/disable fetching; `--check-tags` requires it enabled. `--fetch` overrides configured `fetch: false`. |
| `--force` | `false` | Skip the version comparison and use the version from the registry as-is |
| `--registry`, `-r` | as configured for npm | npm registry for fetching package versions (required if you've explicitly [configured authentication](../../guides/publishing#npm-authentication) for beachball) |
| `--tag` , `-t` | repo/package `tag` or `defaultNpmTag`, otherwise `'latest'` | Sync with the version this npm dist-tag points to |

## Preview a sync

`--dry-run` previews changes without modifying any files:

```sh
beachball sync --dry-run
```

It compares **working-tree** versions with each package's effective npm dist-tag. Only versions that would change are listed; `--force` also includes downgrades.

Packages without a version under the selected dist-tag are listed separately, without distinguishing new packages from existing packages missing that tag.

If `HEAD` is different from the remote copy of the configured target `branch`, a warning is logged, without changing the version comparison. Fetching may occur unless `--no-fetch` is set.

Findings are informational (exit 0). Lookup failures, invalid responses/versions, or a missing target branch cause a nonzero exit.

### Check missing tags

`--check-tags` reports missing git tags for the versions selected by each package's npm dist-tag, even when no version sync is needed. It uses the configured target branch's remote and respects custom git tag settings.

Only existence is checked, not commit targets. Tags are never created or repaired; without `--dry-run`, normal sync updates still apply.

### JSON output

`--json` requires `--dry-run` and writes one JSON report to stdout. Progress, verbose output, and errors use stderr; failures exit nonzero without partial JSON.

```sh
beachball sync --dry-run --check-tags --json
```

```json
{
  "changes": [
    {
      "name": "foo",
      "localVersion": "1.0.0",
      "distTag": "latest",
      "publishedVersion": "1.2.0"
    }
  ],
  "missingVersions": [
    {
      "name": "new-package",
      "localVersion": "0.1.0",
      "distTag": "latest"
    }
  ],
  "warnings": [],
  "comparison": {
    "head": "<HEAD commit>",
    "remote": "origin",
    "branch": "main",
    "remoteHead": "<remote branch commit>"
  },
  "missingTags": ["foo_v1.2.0"]
}
```

Package lists are sorted by name. `missingTags` is sorted, deduplicated, and omitted unless `--check-tags` is requested. Empty findings use empty arrays; HEAD warnings contain `code: "head-out-of-sync"` and a human-readable `message`.
