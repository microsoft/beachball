import type { AuthType } from './Auth';
import type { BumpInfo } from './BumpInfo';
import type { ChangeInfo, ChangeInfoMultiple, ChangeType } from './ChangeInfo';
import type { ChangeFileOptions } from './ChangeFileOptions';
import type { ChangelogOptions } from './ChangelogOptions';
import type { PackageInfo, PackageInfos } from './PackageInfo';

export type BeachballOptions = CliOptions & RepoOptions;

/** Separate options objects, returned for reuse in `getPackageInfos`. */
export interface ParsedOptions {
  /** Only the specified CLI options */
  cliOptions: Partial<CliOptions>;
  /**
   * Only the repo options (will also include the `branch` filled in).
   * NOTE: This may include values that have been overridden by CLI options.
   * This object should only be used when you need to specifically check the config file values.
   */
  repoOptions: Partial<RepoOptions>;
  /** Path to the repo config file */
  configPath: string | undefined;
  /** Merged repo-level options (includes repo, CLI, and defaults) */
  options: BeachballOptions;
}

export interface CliOptions extends Pick<
  RepoOptions,
  | 'access'
  | 'authType'
  | 'branch'
  | 'bump'
  | 'bumpDeps'
  | 'canaryName'
  | 'changehint'
  | 'changeDir'
  | 'commit'
  | 'concurrency'
  | 'depth'
  | 'disallowedChangeTypes'
  | 'disallowDeletedChangeFiles'
  | 'fetch'
  | 'fromRef'
  | 'gitTags'
  | 'gitTimeout'
  | 'keepChangeFiles'
  | 'message'
  | 'npmReadConcurrency'
  | 'packToPath'
  | 'path'
  | 'prereleasePrefix'
  | 'publish'
  | 'push'
  | 'registry'
  | 'retries'
  | 'scope'
  | 'tag'
  | 'timeout'
> {
  /** Consider all packages to have changed */
  all?: boolean;
  configPath?: string;
  dependentChangeType?: ChangeType;
  /** For sync: report version changes without applying them. */
  dryRun?: boolean;
  /** For sync: report missing git tags for the selected published versions. */
  checkTags?: boolean;
  /** For sync --dry-run: emit a machine-readable report. */
  json?: boolean;
  /**
   * For sync: use the version from the registry even if it's older than local.
   */
  forceVersions?: boolean;
  /** Force change files for these packages */
  package?: string | string[];
  /**
   * npm token. This can either come from the CLI option or the `BEACHBALL_NPM_TOKEN`
   * environment variable.
   */
  token?: string;
  /**
   * `BEACHBALL_GIT_TOKEN` environment variable value (should not be passed as a CLI option).
   * This is injected into the environment of spawned git processes using `GIT_CONFIG_*`.
   *
   * (The long environment variable name prevents potential conflicts with other tools.)
   */
  gitToken?: string;
  type?: ChangeType | null;
  verbose?: boolean;
  yes: boolean;

  /** Command being run (not valid as an option), e.g. `change` or `config get` */
  command: string;
  /**
   * Extra positional arguments after the command (e.g. `<name>` for `config get <name>`).
   * @internal
   */
  _extraPositionalArgs?: string[];

  // ONLY add new options here if they only make sense on the command line!
  // Most options should be defined in RepoOptions and added to the Pick<...> above.
}

export interface RepoOptions {
  /**
   * Access level for npm publish.
   * Follows the default behavior from npm, which is `restricted` for scoped packages.
   */
  access?: 'public' | 'restricted';
  /**
   * npm publish auth type for `BEACHBALL_NPM_TOKEN` or `--token`
   * @default 'authtoken'
   */
  authType: AuthType;
  /**
   * The target branch. In the repo or CLI config, this can be specified without a remote name
   * as long as `repository` is set in `package.json` to allow inferring the correct remote.
   *
   * This defaults to the default branch of the default remote.
   * - The default remote is the one matching `repository` in `package.json`, falling back to
   *   `upstream` if defined, the first defined remote, or `origin`.
   * - The default branch is the remote's default branch if defined, falling back to
   *   `git config init.defaultBranch` or `master`.
   *
   * (In the resolved config used internally, the remote name will **always** be included.)
   */
  branch: string;
  /**
   * Whether to bump versions during publish.
   * @default true
   */
  bump: boolean;
  /**
   * Bump dependent packages during publish: e.g. if B is bumped, and A depends on B, also bump A.
   * @default true
   */
  bumpDeps: boolean;
  canaryName?: string;
  /** Options for customizing change files and the change file prompt. */
  changeFile?: ChangeFileOptions;
  /**
   * Hint message for when change files are not detected but required
   * @default 'Run "beachball change" to create a change file'
   */
  changehint: string;
  /**
   * Directory where change files are stored (relative to repo root).
   * @default 'change'
   */
  changeDir: string;
  /**
   * Options for customizing changelog rendering and info saved in the changelog.
   */
  changelog?: ChangelogOptions;
  /**
   * If true, commit change files automatically after `beachball change`.
   * If false, only stage them. (Only applies to the `change` command.)
   * @default true
   */
  commit?: boolean;
  /**
   * Customize the commit message used when committing changes for the `change` and `publish`
   * commands. This can be used to include metadata such as version numbers in the message.
   *
   * For `publish`, this is overridden by the `--message` CLI option.
   *
   * @param options Resolved beachball options (command name is under `.command`)
   * @param packageInfos Metadata about packages (reflecting bumped versions for `publish`). Readonly.
   * @param bumpInfo Bump info, only provided for the `publish` command. Readonly.
   * @returns The commit message, or `undefined` to use the default message.
   */
  commitMessage?: (
    options: BeachballOptions,
    packageInfos: Readonly<PackageInfos>,
    bumpInfo?: Readonly<BumpInfo>
  ) => string | undefined;
  /**
   * Maximum concurrency for write operations.
   * As of writing, this only applies for calling `hooks` and publishing to npm.
   * (See also `npmReadConcurrency`.)
   * @default 1
   */
  concurrency: number;
  /**
   * Maximum concurrency for fetching package versions/tags from the registry.
   * This should be a faster operation than publishing and can use a higher limit.
   * (See `concurrency` for write operations.)
   * @default 5
   */
  // TODO change back to 10 after https://github.com/microsoft/beachball/issues/1143
  npmReadConcurrency: number;
  /**
   * The default dist-tag used for npm publish, if no other `tag` is specified.
   *
   * WARNING: Setting this to `''` causes a fallback to npm's implicit default of `'latest'`.
   * It's **not possible** to publish a package without a dist-tag.
   *
   * @default 'latest'
   */
  defaultNpmTag: string;
  /** What change types are disallowed */
  disallowedChangeTypes?: ChangeType[] | null;
  disallowDeletedChangeFiles?: boolean;
  /**
   * Fetch from remote before doing diff comparisons
   * @default true
   */
  fetch: boolean;
  /**
   * Consider change files modified between this git ref and HEAD.
   * For `change`/`check`, only affects change-file validation; package change detection still uses `branch`.
   */
  fromRef?: string;
  /**
   * Whether to generate changelog files.
   * - `'md'` (default) to generate only CHANGELOG.md
   * - `'json'` to generate only CHANGELOG.json
   * - `true` to generate both CHANGELOG.md and CHANGELOG.json
   * - `false` to skip changelog generation
   * @default 'md'
   */
  generateChangelog: boolean | 'md' | 'json';
  /**
   * Options for bumping package versions together.
   * (For changelog groups, use `BeachballOptions.changelog.groups`.)
   */
  groups?: VersionGroupOptions[];
  /**
   * Whether to create git tags for published packages.
   * Note that `getGitTag` is still respected, overriding this option on a per-package basis.
   * @default true
   */
  gitTags: boolean;
  /**
   * Get package-specific git tag(s). Return `null` to skip tagging this package.
   * If returning an array, the first tag should be the **most specific** to this package.
   *
   * Tags will only be created once if multiple packages return the same tag.
   * Tags differing from `defaultTag` are force-pushed to update existing remote tags.
   *
   * Note that if this is set and returns a value for a package, it overrides `gitTags: false`.
   *
   * @param pkg Package being tagged, including the updated version
   * @param defaultTag The default tag that would be generated for this package (e.g. `pkg_v1.2.3`)
   */
  getGitTag?: (pkg: PackageInfo, defaultTag: string) => string | string[] | null;
  /** Custom pre/post publish actions */
  hooks?: HooksOptions;
  /**
   * Ignore changes in files matching these glob patterns.
   * - Patterns are relative to the repo root and should use forward slashes.
   * - Patterns without a `/` will match against filenames at any depth.
   * - Negations are not supported.
   * - Case-sensitive matching behavior varies by OS, so it's best to ensure the patterns follow
   *   the actual casing used by files.
   *
   * In repos that don't use a supported monorepo manager (npm/yarn/pnpm workspaces, rush, lerna),
   * this is also applied to `package.json` paths when globbing for packages. The most common case
   * for this is a repo that's actually a single package, but it has test fixtures checked in
   * which also contain `package.json` files, and those fake packages should be ignored.
   * (To ignore "real" packages, you should use the `scope` option or set `"private": true` instead.)
   */
  ignorePatterns?: string[];
  keepChangeFiles?: boolean;
  /** For the `change` command, change message. For the `publish` command, commit message. */
  message?: string;
  /**
   * The directory to run beachball in.
   * This is assumed to be the project root (monorepo manager root or git root).
   *
   * In real usage, this will be an absolute path determined relative to `process.cwd()`.
   * In tests which don't use the filesystem, this may be an empty string or fake path.
   */
  path: string;
  /** Prerelease prefix for packages that are specified to receive a prerelease bump */
  prereleasePrefix?: string | null;
  /**
   * This is for prerelease. Set it to "0" for zero-based or "1" for one-based.
   * Set it to false to omit the prerelease number.
   * @default "0"
   */
  identifierBase?: '0' | '1' | false;
  /**
   * Whether to publish to the npm registry
   * @default true
   */
  publish: boolean;
  /**
   * Run `npm publish`/`pack` from this directory for each package, instead of the package root.
   * This is for **advanced scenarios only**; the user is responsible for ensuring that the directory
   * contains all appropriate contents (likely via a prepublish hook), including `package.json`
   * reflecting version bumps.
   * - If a string, it must be a relative path, and is resolved from each package root.
   * - If a function, it may return either an absolute path, or a relative path from the package root.
   */
  publishRoot?:
    | string
    // If you need additional info added to the params, please open an issue
    | ((params: {
        /** Absolute path to the package root */
        packageRoot: string;
        /** Resolved beachball options */
        options: BeachballOptions;
      }) => string);
  /**
   * Instead of publishing to npm, pack packages to tgz files in numbered subfolders under this path,
   * based on dependency tree layers (leaves first). There will also be a file `versions.json` at
   * the top level with the versions of the packed packages in each layer. (Implies `publish: false`.)
   */
  packToPath?: string;
  /**
   * Whether to push to the remote git branch when publishing
   * @default true
   */
  push: boolean;
  /**
   * npm registry for getting package info and publishing.
   * This respects the registry configured for `npm`.
   *
   * **Temporary exception:** Due to unfinished features, this is required if you've set
   * `BEACHBALL_NPM_TOKEN` or `--token`.
   */
  registry?: string;
  /**
   * Number of retries for a package publish before failing
   * @default 3
   */
  retries: number;
  /**
   * Only apply commands to package paths matching these glob patterns.
   * - Negations ARE supported: e.g. `['packages/foo/*', '!packages/foo/bar']`
   * - Patterns are relative to the repo root and should use forward slashes.
   * - Case-sensitive matching behavior varies by OS, so it's best to ensure the patterns follow
   *   the actual casing used by files.
   *
   * Note that if you have multiple sets of packages with different scopes,
   * `groupChanges` is not supported.
   */
  scope?: string[] | null;
  /**
   * npm dist-tag when publishing.
   * If not specified, uses `defaultNpmTag` (which defaults to `'latest'`).
   *
   * WARNING: Setting this to `''` causes a fallback to `defaultNpmTag` or `'latest'`.
   * It's **not possible** to publish a package without a dist-tag.
   *
   * This does NOT create a corresponding git tag. Use `getGitTag` for custom git tags.
   */
  tag?: string;
  /** Timeout for npm operations (other than install, which is expected to take longer) */
  timeout?: number;
  /** Timeout for `git push` operations */
  gitTimeout?: number;
  /** Transformations for change files */
  transform?: TransformOptions;
  /** Put multiple changes in a single changefile */
  groupChanges?: boolean;
  /** For shallow clones only: Depth of git history to consider when fetching */
  depth?: number;
}

export interface PackageOptions extends Partial<
  Pick<RepoOptions, 'gitTags' | 'disallowedChangeTypes' | 'defaultNpmTag' | 'tag'>
> {
  /**
   * In most cases, you should use `private: true` to disable publishing a package. This option is
   * **ONLY** for cases where a package shouldn't be published, but you still want it to require
   * change files and go through the bumping process (changelogs, version bumps, git tags).
   * An example in the beachball repo is management of the GitHub actions it provides.
   *
   * Does NOT work to enable publishing a package that wouldn't otherwise be published.
   */
  shouldPublish?: false;
}

/**
 * Options for bumping package versions together.
 *
 * For changelog groups, use `BeachballOptions.changelog.groups` (`ChangelogGroupOptions`).
 */
export interface VersionGroupOptions {
  /** name of the version group */
  name: string;

  /**
   * Glob pattern(s) for package paths to include in this group.
   * Patterns are relative to the repo root and should use forward slashes.
   * Negations are handled with `exclude`.
   *
   * If `true`, include all packages except those matching `exclude`.
   */
  include: string | string[] | true;

  /**
   * Glob pattern(s) for package paths to exclude from this group.
   * Patterns are relative to the repo root and should use forward slashes.
   *
   * NOTE: As of v3, you must use non-negated patterns here (the previous bug requiring
   * negated patterns has been fixed).
   */
  exclude?: string | string[];

  /**
   * Disallowed change types for the group.
   * (If a package is in a group, it can't specify its own `disallowedChangeTypes`.)
   */
  disallowedChangeTypes: ChangeType[] | null;
}

export interface HooksOptions {
  /**
   * Runs for each package after version bumps have been processed, but before npm publish
   * (only for packages that will be published).
   *
   * This allows for file modifications which will be reflected in the published package but not be
   * reflected in the repository. For changes which should also be committed, use `postbump`.
   *
   * @param packageRoot The path to the package root directory
   * @param name The name of the package as defined in package.json
   * @param bumpedVersion The **post-bump** version of the package to be published
   * @param packageInfos **Read-only** info about all packages in the repo after bumping
   */
  prepublish?: (
    packageRoot: string,
    name: string,
    bumpedVersion: string,
    packageInfos: Readonly<PackageInfos>
  ) => void | Promise<void>;

  /**
   * Runs for each package after the npm publish command (only for packages that were published).
   * Any file changes made in this step will **not** be committed or published.
   *
   * @param packageRoot The path to the package root directory
   * @param name The name of the package as defined in package.json
   * @param bumpedVersion The post-bump version of the package to be published
   * @param packageInfos **Read-only** info about all packages in the repo after bumping
   */
  postpublish?: (
    packageRoot: string,
    name: string,
    bumpedVersion: string,
    packageInfos: Readonly<PackageInfos>
  ) => void | Promise<void>;

  /**
   * Runs for each bumped package, **before** writing changelog and package.json updates to the
   * filesystem (but after bumping in memory). Skipped if `bump: false`.
   *
   * In the `bump` flow, this is called once for each bumped package.
   * In the `publish` flow, it's called twice:
   * 1. when generating version bumps and changelogs to commit/push
   * 2. before publishing to npm
   *
   * File changes will be committed (`bump`) or published (`publish`), but will NOT modify
   * the in-memory version bumps which have already happened.
   *
   * @param packageRoot The path to the package root directory
   * @param name The name of the package as defined in package.json
   * @param bumpedVersion The **bumped version** of the package to be published. If you want the
   * original version prior to bumping, read it from `package.json`.
   * (The hook name `prebump` refers to the hook being called before updates are *written*.)
   */
  prebump?: (
    packageRoot: string,
    name: string,
    // Using the bumped version seems to have been the intent in the original PR: https://github.com/microsoft/beachball/pull/608
    bumpedVersion: string
    // This hook does NOT receive PackageInfos, since that's easily misunderstood as being able to
    // modify it, which won't fully work as expected. Any such scenarios would be better addressed
    // by opening an issue to figure out a proper solution (likely a new config option).
  ) => void | Promise<void>;

  /**
   * Runs for each bumped package, **after** writing changelog and package.json updates to the
   * filesystem, but before pushing or publishing. Skipped if `bump: false`.
   *
   * In the `bump` flow, this is called once for each bumped package.
   * In the `publish` flow, it's called twice:
   * 1. when generating version bumps and changelogs to commit/push
   * 2. before publishing to npm
   *
   * File changes will be committed (`bump`) or published (`publish`).
   *
   * @param packageRoot The path to the package root directory
   * @param name The name of the package as defined in package.json
   * @param bumpedVersion The **post-bump** version of the package to be published
   * @param packageInfos **Read-only** info about all packages in the repo after bumping
   */
  postbump?: (
    packageRoot: string,
    name: string,
    bumpedVersion: string,
    packageInfos: Readonly<PackageInfos>
  ) => void | Promise<void>;

  /**
   * Runs once after all bumps to all packages before committing changes.
   * Files modified in this step will be automatically committed (but not published).
   * @param cwd The monorepo root path
   */
  precommit?: (cwd: string) => void | Promise<void>;
}

export interface TransformOptions {
  /**
   * Runs for each change file after reading them from disk.
   *
   * This allows for adding or editing information in the change files without modifying them on disk.
   */
  changeFiles?: (
    changeInfo: ChangeInfo | ChangeInfoMultiple,
    changeFilePath: string,
    context: {
      /**
       * The beachball command that is being run when this transform is invoked, e.g. `"change"`.
       * Can be used to selectively run the transform on a specific beachball command.
       */
      command: string;
    }
  ) => ChangeInfo;
}
