---
tags:
  - bump
category: doc
---

# Version bump algorithm

Bumping a single package is a simple task of finding the maximum pending change type and applying the resulting semver bump. The [release overview](../overview#from-change-files-to-a-release) shows that basic process.

Things get more complicated when we introduce the concepts of dependent package bumping and version groups. This is where Beachball really shines in comparison to certain other tools, since it was designed with large monorepos and complex dependency graphs in mind.

Beachball calculates updated versions from pending change files, current package versions and dependency ranges, version groups, and repository options. The result includes version and dependency-range updates; it is not just a list of packages whose source files changed.

## Which packages are affected?

The calculation starts with pending change files. Version changes can then propagate to dependent packages and other members of a version group. A package can therefore receive a version bump or dependency-range update without having a change file of its own.

`bump` writes the calculated updates locally. `publish` uses the same calculation and also publishes eligible packages to npm and pushes to git (by default).

For example, assume these packages all start at `1.0.0`, with no version groups and default dependent bumping:

<!-- prettier-ignore -->
| Package | Input | Calculated updates | Published by `publish`? |
| ------- | ----- | ------------------ | ----------------------- |
| `foo-colors` | Pending `minor` change | Version becomes `1.1.0` | Yes |
| `foo-button` | No pending change; depends on exactly `foo-colors@1.0.0` | Dependency becomes `foo-colors@1.1.0`; own version becomes `1.0.1` | Yes |
| `internal-tool` | Pending `patch` change; `beachball.shouldPublish: false` | Version becomes `1.0.1` | No |
| `docs-site` | `private: true` | No version bump | No |

Private packages are not version-bumped or published. The special option `beachball.shouldPublish: false` on a non-private package _skips npm publication_ but retains version and changelog updates. Published packages must not depend on either kind of unpublished package through production dependencies.

## Dependency and group propagation

The following graph illustrates how a direct change can propagate through dependencies and version groups:

```mermaid
graph TD
  app --> fooLib
  fooLib --> fooUtils
  app --> componentLib

  subgraph "utils"
    fooUtils --> styleUtils
    fooUtils --> dateUtils
  end
```

### Dependent version bumping

In the above example, the `app` package is dependent on `fooLib`. Let's assume that the developer has created a `minor` change inside `fooLib`. By default, `beachball` will also bump `app` with a `patch` change type, like this:

```mermaid
graph TD
  app -. patch .-> appNext["app'"]
  fooLib -. minor .-> fooLibNext["fooLib'"]

  subgraph "current"
    app --> fooLib
  end

  subgraph "bumped"
    appNext --> fooLibNext
  end
```

To modify what the dependent package bumped change type would be (e.g. making `app` also bump with `minor` in the above example), you have to modify the change file to specify this. Here's an example of a change file under `/change`:

```diff
{
  "comment": "Upgrading fooLib",
  "type": "patch",
  "packageName": "fooLib",
  "email": "me@me.me",
  "commit": "b785112c03f063b71d936ff052470817019267d4",
  "date": "2019-06-20T22:54:59.172Z",
+ "dependentChangeType": "minor"
}
```

### Grouped bumping

In the above example, `fooUtils`, `styleUtils`, `dateUtils` all belong to a `utils` group. Whenever one of those packages get bumped, the entire group would get bumped by the same change type. We can illustrate it like so:

```mermaid
graph TD
  subgraph "utils"
    fooUtils --> styleUtils
    fooUtils --> dateUtils
  end

  subgraph "utils'"
    fooUtilsNext[fooUtils'] --> styleUtilsNext["styleUtils'"]
    fooUtilsNext --> dateUtilsNext["dateUtils'"]
  end

  fooUtils -. minor .-> fooUtilsNext
  styleUtils -. minor .-> styleUtilsNext
  dateUtils -. minor .->dateUtilsNext
```

> NOTE: the group get bumped together even if it is part of a dependent package bump. In other words, package bumps propagate their changes via dependent package bumps as well as group package bumps.
