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
| Setting | Purpose |
| ------- | ------- |
| [`groupChanges`][grouped-change-files] | Store multiple packages' change entries in one JSON change file |
| [`scope`][scoping] | Select included/excluded packages for an operation |
| [`groups`][version-groups] | Apply a shared bump type to packages in a version group (does **not** force identical version numbers or combine changelogs) |
| [`changelog.groups`][grouped-changelogs] | Write a combined changelog for selected packages (does **not** impact version bumping) |

## Version groups

Without version groups, packages are bumped according to the standard [bump algorithm](./bump-algorithm): considering their own [change files](../guides/change-files) or changes to their in-repo dependencies.

In a version group (`groups` option), when any package in the group is bumped, all packages in the group receive the **same bump _type_**: the maximum of package bump types within the group. For example, a `minor` bump of grouped packages `foo@1.2.0` and `bar@3.4.0` gives new versions `foo@1.3.0` and `bar@3.5.0`.

This is **not lock-step versioning** (where all packages use the exact same version): `beachball` only applies the same bump _type_ to each package's current version. There's an open [feature request](https://github.com/microsoft/beachball/issues/214) discussing full lock step versioning.

Group bumps can propagate to dependent packages and other version groups. See the [version bump algorithm](./bump-algorithm#dependency-and-group-propagation) for how these updates interact.

Version groups **do not** automatically combine changelogs or limit package scope. Configure [grouped changelogs][grouped-changelogs] and [package scoping][scoping] separately.

### Configuring version groups

See [`VersionGroupOptions`][version-group-options] in the configuration reference for supported options and membership constraints.

This example includes all packages under `packages/groupfoo`, except `packages/groupfoo/bar`, and disallows major changes.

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

## Grouped changelogs

By default, Beachball releases generate a `CHANGELOG.md` file in each affected package's directory. A section for each version records the descriptions from consumed change files; dependent updates can also be included.

A **changelog group** (`changelog.groups` option) combines entries from selected packages into one changelog file. It **does not** impact version calculation or require the packages to belong to a version group.

### Configuring grouped changelogs

See [`ChangelogGroupOptions`][changelog-group-options] in the configuration reference for supported options.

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
- `bar@2.1.0`
  - bar change (example@example.com)
```

[version-groups]: #version-groups
[grouped-changelogs]: #grouped-changelogs
[scoping]: ../reference/configuration#scoping
[grouped-change-files]: ../guides/change-files#grouped-change-files
[version-group-options]: ../reference/configuration#versiongroupoptions
[changelog-group-options]: ../reference/configuration#changeloggroupoptions
