import semver from 'semver';
import { getCurrentHash } from 'workspace-tools';
import type { BeachballOptions } from '../types/BeachballOptions';
import { getPackageTagVersions } from '../packageManager/getPackageVersions';
import { setDependentVersions } from '../bump/setDependentVersions';
import { updateLockFile } from '../bump/updateLockFile';
import { updatePackageJsons } from '../bump/updatePackageJsons';
import type { BasicCommandContext } from '../types/CommandContext';
import type { PackageInfo } from '../types/PackageInfo';
import { BeachballError } from '../types/BeachballError';
import { getPackageDistTag } from '../packageManager/npmArgs';
import { getPackageTags } from '../bump/calculatePackageTags';
import { getRemoteBranch } from '../git/getRemoteBranch';
import { getRemoteRefs } from '../git/getRemoteRefs';

export type SyncCommandContext = Pick<BasicCommandContext, 'originalPackageInfos' | 'scopedPackages'>;

interface SyncPackageVersion {
  name: string;
  localVersion: string;
  distTag: string;
}

interface SyncReport {
  comparison?: { head: string; remote: string; branch: string; remoteHead: string };
  changes: (SyncPackageVersion & { publishedVersion: string })[];
  missingVersions: SyncPackageVersion[];
  missingTags?: string[];
  warnings: { code: 'head-out-of-sync'; message: string }[];
}

/**
 * Sync with the latest versions on the registry.
 */
export async function sync(options: BeachballOptions, context: SyncCommandContext): Promise<void> {
  if (options.json && !options.dryRun) {
    throw new BeachballError('--json requires --dry-run for sync.');
  }
  if (options.checkTags && options.fetch === false) {
    throw new BeachballError('--check-tags cannot be used with --no-fetch or fetch: false.');
  }
  const { originalPackageInfos: packageInfos, scopedPackages } = context;

  const infos = Object.values(packageInfos).filter(info => !info.private && scopedPackages.has(info.name));

  // Reserve stdout for the JSON report, including when verbose logging is enabled.
  const progress = `Getting versions from registry for ${infos.length} package(s)...`;
  if (!options.json) {
    console.log(progress);
  } else if (options.verbose) {
    console.error(progress);
  }

  // Diagnostics must distinguish failed lookups from missing versions; plain sync stays lenient.
  const publishedVersions = await getPackageTagVersions(
    infos,
    options.json ? { ...options, verbose: false } : options,
    !!(options.dryRun || options.checkTags)
  );

  // Finish diagnostics before any mutations, even when --check-tags accompanies an actual sync.
  if (options.dryRun || options.checkTags) {
    await reportSync(infos, publishedVersions, options);
  }
  if (options.dryRun) {
    return;
  }

  const modifiedPackages = new Set<string>();

  for (const info of infos) {
    const pkg = info.name;
    if (publishedVersions[pkg]) {
      const publishedVersion = publishedVersions[pkg];

      if (publishedVersion && (options.forceVersions || semver.lt(info.version, publishedVersion))) {
        console.log(
          `There is a newer version of "${pkg}@${info.version}". Syncing to the published version ${publishedVersion}`
        );

        packageInfos[pkg].version = publishedVersion;
        modifiedPackages.add(pkg);
      }
    }
  }

  // Update dependencies on the packages with updated versions (only need to include package.json updates)
  const dependentModifiedPackages = setDependentVersions({
    bumpInfo: { packageInfos, scopedPackages, modifiedPackages },
    options,
    skipImplicitBumps: true,
  });
  // Add the dependent modified packages to the list that needs to be updated on disk
  // (this is a different purpose than other use of modifiedPackages)
  Object.keys(dependentModifiedPackages).forEach(pkg => modifiedPackages.add(pkg));

  updatePackageJsons(modifiedPackages, packageInfos);
  await updateLockFile(options);
}

/** Collect diagnostics before any repair, then render the text or JSON report. */
async function reportSync(
  infos: PackageInfo[],
  publishedVersions: Record<string, string>,
  options: BeachballOptions
): Promise<void> {
  const report: SyncReport = { changes: [], missingVersions: [], warnings: [] };
  const expectedTags = new Set<string>();

  for (const info of [...infos].sort((a, b) => a.name.localeCompare(b.name))) {
    const publishedVersion = publishedVersions[info.name];
    if (!semver.valid(info.version) || (publishedVersion !== undefined && !semver.valid(publishedVersion))) {
      throw new BeachballError(
        `Invalid version for "${info.name}": local=${info.version}, published=${publishedVersion ?? '(missing)'}`
      );
    }
    const pkg: SyncPackageVersion = {
      name: info.name,
      localVersion: info.version,
      distTag: getPackageDistTag(info, options),
    };
    if (publishedVersion === undefined) {
      // This includes both unpublished packages and packages missing the selected dist-tag.
      report.missingVersions.push(pkg);
      continue;
    }
    // Forced sync can process equal versions, but the preview should list only actual version changes.
    if (info.version !== publishedVersion && (options.forceVersions || semver.lt(info.version, publishedVersion))) {
      report.changes.push({ ...pkg, publishedVersion });
    }
    if (options.checkTags) {
      // Check published versions even for unchanged packages, reusing publish's custom/disabled tag rules.
      for (const { tag } of getPackageTags({ ...info, version: publishedVersion }, options) ?? []) {
        expectedTags.add(tag);
      }
    }
  }

  // TODO: VERIFY THIS IS ALL REALLY NEEDED
  // Query the live branch and tags together; local remote-tracking refs and tags may be stale.
  const { remote, remoteBranch } = getRemoteBranch(options);
  const branchRef = `refs/heads/${remoteBranch}`;
  const patterns = [...(options.dryRun ? [branchRef] : []), ...(expectedTags.size ? ['refs/tags/*'] : [])];
  const remoteRefs = patterns.length ? await getRemoteRefs(patterns, options) : {};
  if (options.dryRun) {
    const head = getCurrentHash({ cwd: options.path });
    if (!head) {
      throw new BeachballError('Could not resolve HEAD.');
    }
    const remoteHead = remoteRefs[branchRef];
    if (!remoteHead) {
      throw new BeachballError(`Target branch "${remote}/${remoteBranch}" does not exist on the remote.`);
    }
    report.comparison = { head, remote, branch: remoteBranch, remoteHead };
    if (head !== remoteHead) {
      // Warn about checkout context without changing the working-tree versions used for comparison.
      report.warnings.push({
        code: 'head-out-of-sync',
        message:
          `HEAD (${head}) differs from ${remote}/${remoteBranch} (${remoteHead}). ` +
          'Comparing working-tree package versions.',
      });
    }
  }
  if (options.checkTags) {
    report.missingTags = [...expectedTags].filter(tag => !remoteRefs[`refs/tags/${tag}`]).sort();
  }

  // Render only after all lookups succeed, so failures cannot leave a partial JSON report.
  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  for (const warning of report.warnings) {
    console.warn(`[WARN] ${warning.message}`);
  }
  if (options.dryRun) {
    console.log(
      report.changes.length
        ? 'Package versions to sync:\n' +
            report.changes
              .map(pkg => `  ${pkg.name}: ${pkg.localVersion} -> ${pkg.publishedVersion} (tag: ${pkg.distTag})`)
              .join('\n')
        : 'No package versions need syncing.'
    );
    if (report.missingVersions.length) {
      console.log(
        'No published version for the selected npm dist-tag:\n' +
          report.missingVersions.map(pkg => `  ${pkg.name}@${pkg.localVersion} (tag: ${pkg.distTag})`).join('\n')
      );
    }
  }
  if (report.missingTags) {
    console.log(
      report.missingTags.length
        ? `Missing git tags on "${remote}":\n` + report.missingTags.map(tag => `  ${tag}`).join('\n')
        : 'No expected git tags are missing.'
    );
  }
}
