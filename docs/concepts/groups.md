---
tags:
  - groups
  - lock step
category: doc
---

# Version and changelog groups

`beachball` supports different ways of grouping packages together or limiting the packages considered.

- [**Version groups**][version-groups] allow bumping packages together.
- [**Grouped changelogs**][grouped-changelogs] allow grouping changelog entries for multiple packages into a single file.

You can also use [**scoping**][scoping] to limit which packages are considered, either for a specific operation or at all.

## Choosing a grouping policy

These settings solve different problems and can be used independently:

<!-- prettier-ignore -->
| Setting | Purpose | Does not do |
| ------- | ------- | ----------- |
| [`scope`][scoping] | Select packages for an operation using include/exclude globs. | Make selected packages share versions or changelogs. |
| [`groups`][version-groups] | Apply a shared bump type to members of a version group. | Force identical version numbers or combine change files. |
| [`groupChanges`][grouped-change-files] | Store multiple packages' change entries in one JSON change file. | Synchronize versions or group changelog output. |
| [`changelog.groups`][grouped-changelogs] | Write a combined changelog for selected packages. | Change their version-bump policy or npm publication eligibility. |

For example, packages at `1.2.0` and `3.4.0` in the same version group become `1.3.0` and `3.5.0` after a shared minor bump, not two copies of the same version.

## Version groups

By default, all packages in the repository are only bumped based on the changes specified in their own [change files](../guides/change-files) (or if their in-repo dependencies are bumped and `bumpDeps` is enabled). Developers are expected to create change files specifying the bump type for each package as they go.

For cases where it's necessary to bump packages together, `beachball` also provides a concept of version groups. Whenever one package in a group is bumped, the versions of all packages in the group will be updated with the **same bump type**.

> Note: this is slightly different from lock step versioning (where all packages use the exact same version): `beachball` only applies the same bump _type_ to each package's current version. There's an open [feature request](https://github.com/microsoft/beachball/issues/214) discussing full lock step versioning.

> Note: a package cannot belong to multiple groups - `beachball` will not allow its commands to work with that configuration

### Configuring version groups

Version groups can be added to the [configuration file](../reference/configuration). See the [`VersionGroupOptions` source][group-options-source] for full details.

<!-- prettier-ignore -->
| Name | Type | Description |
| ---- | ---- | ----------- |
| `name` | `string` | Name of the version group |
| `include` | `string \| string[] \| true` | glob pattern(s) for package paths to include (see [notes on globs][glob-matching]). If `true`, include all packages except those matching `exclude`. |
| `exclude` | `string \| string[]` | glob pattern(s) for package paths to exclude (see [notes on globs][glob-matching]). |
| `disallowedChangeTypes` | `ChangeType[] \| null` | Disallow these change types for the group. |

Example:

```json
{
  "groups": [
    {
      "name": "group name",
      "include": ["packages/groupfoo/*"],
      "exclude": ["packages/groupfoo/bar"],
      "disallowedChangeTypes": ["major"]
    }
  ]
}
```

Note that [grouped changelogs][grouped-changelogs] or [package scoping][scoping] must be configured separately.

## Grouped changelogs

By default, releases generate `CHANGELOG.md` in the affected packages' directories. A section for each version records the descriptions from consumed change files; dependent updates can also be included.

To show changes for multiple packages in one changelog, use the `changelog.groups` option. See the [`ChangelogGroupOptions` source][group-options-source] for full details.

<!-- prettier-ignore -->
| Name | Type | Description |
| ---- | ---- | ----------- |
| `mainPackageName` | `string` | The main package which a group of changes bubbles up to. |
| `include` | `string \| string[] \| true` | glob pattern(s) for package paths to include (see [notes on globs][glob-matching]). If `true`, include all packages except those matching `exclude`. |
| `exclude` | `string \| string[]` | glob pattern(s) for package paths to exclude (see [notes on globs][glob-matching]). |
| `changelogPath` | `string` | Put the grouped changelog file under this directory. Can be relative to the root, or absolute. |

In this example, changelogs for all packages under `packages/*` (except `packages/baz`) are written to a `CHANGELOG.md` at the repo root (`.`), with `foo` as the main package. (To replace `foo`'s usual changelog with a grouped one, you'd specify `changelogPath` as the path to `foo` instead, e.g. `packages/foo`.)

```json
{
  "changelog": {
    "groups": [
      {
        "mainPackageName": "foo",
        "changelogPath": ".",
        "include": ["packages/*"],
        "exclude": ["packages/baz"]
      }
    ]
  }
}
```

The result looks something like this:

```md
# Change Log - foo

## 1.1.0

Tue, 19 Nov 2024 08:03:08 GMT

### Minor changes

- `foo`
  - some change (example@example.com)
  - other change (example@example.com)
- `bar`
  - bar change (example@example.com)
```

[version-groups]: #version-groups
[grouped-changelogs]: #grouped-changelogs
[scoping]: ../reference/configuration#scoping
[grouped-change-files]: ../guides/change-files#grouped-change-files
[glob-matching]: ../reference/configuration#glob-matching
[group-options-source]: https://github.com/microsoft/beachball/blob/main/packages/beachball/src/types/ChangelogOptions.ts
