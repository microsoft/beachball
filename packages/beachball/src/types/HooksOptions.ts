import type { PackageInfo, PackageInfos } from './PackageInfo';

/**
 * Hooks options. Top-level hooks are deprecated (use hooks under `packages` or `repo`).
 */
export interface HooksOptions {
  /** Hooks which run once per affected package. */
  packages?: PackageHooksOptions;

  /** Hooks which run once for the repository. */
  repo?: RepoHooksOptions;

  /**
   * **Deprecated:**
   * Runs for each package after version bumps have been processed, but before npm publish
   * (only for packages that will be published). Skipped if `publish: false`.
   *
   * This allows for file modifications which will be reflected in the published package but not be
   * reflected in the repository. For changes which should also be committed, use `postbump`.
   *
   * @param packageRoot The path to the package root directory
   * @param name The name of the package as defined in package.json
   * @param bumpedVersion The **post-bump** version of the package to be published
   * @param packageInfos **Read-only** info about all packages in the repo after bumping
   * @deprecated Use `hooks.packages.prepublish` or `hooks.repo.prepublish`.
   */
  prepublish?: (
    packagePath: string,
    name: string,
    version: string,
    packageInfos: Readonly<PackageInfos>
  ) => void | Promise<void>;

  /**
   * **Deprecated:**
   * Runs for each package after the npm publish command (only for packages that were published).
   * Skipped if `publish: false`.
   *
   * Any file changes made in this step will **not** be committed or published.
   *
   * @param packageRoot The path to the package root directory
   * @param name The name of the package as defined in package.json
   * @param bumpedVersion The post-bump version of the package to be published
   * @param packageInfos **Read-only** info about all packages in the repo after bumping
   * @deprecated Use `hooks.packages.postpublish` or `hooks.repo.postpublish`.
   */
  postpublish?: (
    packagePath: string,
    name: string,
    version: string,
    packageInfos: Readonly<PackageInfos>
  ) => void | Promise<void>;

  /**
   * **Deprecated:**
   * Runs for each bumped package, **before** writing changelog and package.json updates to the
   * filesystem (but after bumping in memory). Skipped if `bump: false`.
   *
   * **This hook may NOT modify the in-memory version bumps which have already completed!**
   * If you have a scenario where additional modifications are needed, please open an issue.
   *
   * With the `bump` command, this is called once per bumped package.
   *
   * With the `publish` command, it's usually called twice per bumped package
   * (file changes will be committed/published):
   * 1. before publishing to npm
   * 2. when generating version bumps and changelogs to commit/push (once per bump/push attempt)
   *
   * @param packageRoot The path to the package root directory
   * @param name The name of the package as defined in package.json
   * @param bumpedVersion The **bumped version** of the package to be published. If you want the
   * original version prior to bumping, read it from `package.json`.
   * (The hook name `prebump` refers to the hook being called before updates are *written*.)
   * @deprecated Use `hooks.packages.prebump` or `hooks.repo.prebump`.
   */
  prebump?: (packagePath: string, name: string, version: string) => void | Promise<void>;

  /**
   * **Deprecated:**
   * Runs for each bumped package, **after** writing changelog and package.json updates to the
   * filesystem, but before pushing or publishing. Skipped if `bump: false`.
   *
   * With the `bump` command, this is called once per bumped package.
   *
   * With the `publish` command, it's usually called twice per bumped package
   * (file changes will be committed/published):
   * 1. before publishing to npm
   * 2. when generating version bumps and changelogs to commit/push (once per bump/push attempt)
   *
   * @param packageRoot The path to the package root directory
   * @param name The name of the package as defined in package.json
   * @param bumpedVersion The **post-bump** version of the package to be published
   * @param packageInfos **Read-only** info about all packages in the repo after bumping
   * @deprecated Use `hooks.packages.postbump` or `hooks.repo.postbump`.
   */
  postbump?: (
    packagePath: string,
    name: string,
    version: string,
    packageInfos: Readonly<PackageInfos>
  ) => void | Promise<void>;

  /**
   * **Deprecated:**
   * Runs once after all bumps to all packages before committing changes.
   * Files modified in this step will be automatically committed (but not published).
   * @param cwd The monorepo root path
   * @deprecated Use `hooks.repo.precommit`.
   */
  precommit?: (cwd: string) => void | Promise<void>;
}

export interface PackageHookContext {
  /** Path to the package root directory. */
  packageRoot: string;

  /**
   * **Read-only** package info **after** bumping.
   *
   * Modifying this in any hook is **NOT** likely to fully work as desired. If you have a scenario
   * where additional modifications are needed, please open an issue to figure out a proper solution,
   * such as a new config option.
   */
  packageInfo: Readonly<PackageInfo>;

  // If there's a use case for the full packageInfos, it can be added later.
}

export interface PackageHooksOptions {
  /**
   * Runs for each bumped package, **before** writing changelog and package.json updates to the
   * filesystem, but **after** bumping in memory. Skipped if `bump: false`.
   *
   * **This hook may NOT modify the in-memory version bumps which have already completed!**
   * If you have a scenario where additional modifications are needed, please open an issue.
   *
   * With the `bump` command, this is called once per bumped package.
   *
   * With the `publish` command, it's usually called twice per bumped package
   * (file changes will be committed/published):
   * 1. before publishing to npm
   * 2. when generating version bumps and changelogs to commit/push (once per bump/push attempt)
   *
   * @param context **Read-only** package context reflecting the version and dependencies **after** bumping.
   * If you want the original version/content, read it from package.json on disk.
   */
  prebump?: (context: Pick<PackageHookContext, 'packageRoot'>) => void | Promise<void>;

  /**
   * Runs for each bumped package, **after** writing changelog and package.json updates to the
   * filesystem, but before pushing or publishing. Skipped if `bump: false`.
   *
   * With the `bump` command, this is called once per bumped package.
   *
   * With the `publish` command, it's usually called twice per bumped package
   * (file changes will be committed/published):
   * 1. before publishing to npm
   * 2. when generating version bumps and changelogs to commit/push (once per bump/push attempt)
   */
  postbump?: (context: PackageHookContext) => void | Promise<void>;

  /**
   * Runs for each package that will be published after version bumps have been processed, but
   * before npm publish. Skipped if `publish: false`.
   *
   * This allows for file modifications which will be reflected in the published package but not in
   * the committed code. For changes which should also be committed, use `postbump`.
   */
  prepublish?: (context: PackageHookContext) => void | Promise<void>;

  /**
   * Runs for each package that was published after **all** npm publishing completes successfully.
   * Skipped if `publish: false`.
   *
   * Any file changes made in this step will **not** be committed or published.
   */
  postpublish?: (context: PackageHookContext) => void | Promise<void>;
}

export interface RepoHookContext {
  /** Path to the monorepo/project root (usually the repository root). */
  root: string;

  /**
   * **Read-only** info about all packages in the repo **after** bumping.
   *
   * Modifying this in any hook is **NOT** likely to fully work as desired. If you have a scenario
   * where additional modifications are needed, please open an issue to figure out a proper solution,
   * such as a new config option.
   */
  packageInfos: Record<string, Readonly<PackageInfo>>;

  /**
   * Read-only list of package names that are affected by the current operation (bump or npm publish).
   *
   * (The list for each operation will be the same unless a package uses `shouldPublish: false`.)
   */
  affectedPackages: readonly string[];
}

export interface RepoHooksOptions {
  /**
   * Runs once for the repo, **before** the package `prebump` hooks and before writing changelog and
   * package.json updates to the filesystem, but **after** bumping in memory. Skipped if `bump: false`.
   *
   * With the `bump` command, this is called once.
   *
   * With the `publish` command, it's usually called twice:
   * 1. before publishing to npm
   * 2. when generating version bumps and changelogs to commit/push (once per bump/push attempt)
   */
  // This hook does NOT receive PackageInfos, since that's easily misunderstood as being able to
  // modify it, which won't fully work as expected. Any such scenarios would be better addressed
  // by opening an issue to figure out a proper solution (likely a new config option).
  prebump?: (context: Omit<RepoHookContext, 'packageInfos'>) => void | Promise<void>;

  /**
   * Runs once for the repo, **after** writing changelog and package.json updates to the filesystem
   * and after all package `postbump` hooks, but before pushing or publishing. Skipped if `bump: false`.
   *
   * With the `bump` command, this is called once.
   *
   * With the `publish` command, it's usually called twice
   * (file changes will be committed/published):
   * 1. before publishing to npm
   * 2. when generating version bumps and changelogs to commit/push (once per bump/push attempt)
   */
  postbump?: (context: RepoHookContext) => void | Promise<void>;

  /**
   * Runs once for the repo after version bumps have been processed, but before the package
   * `prepublish` hooks and npm publish. Skipped if no packages will be published.
   *
   * This allows for file modifications which will be reflected in published packages but not in
   * the committed code. For changes which should also be committed, use `postbump`.
   */
  prepublish?: (context: RepoHookContext) => void | Promise<void>;

  /**
   * Runs once for the repo after all npm publish commands and package `postpublish` hooks complete
   * successfully. Skipped if no packages were published or if publishing fails.
   *
   * Any file changes made in this step will **not** be committed or published.
   */
  postpublish?: (context: RepoHookContext) => void | Promise<void>;

  /**
   * Runs once per bump/push attempt after bumping all packages and merging with the target branch,
   * but before committing changes. Skipped if `bump: false` or `push: false`.
   *
   * Files modified in this step will be automatically committed (but not published).
   */
  precommit?: (context: Pick<RepoHookContext, 'root'>) => void | Promise<void>;
}
