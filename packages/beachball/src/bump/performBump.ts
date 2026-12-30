import { unlinkChangeFiles } from '../changefile/unlinkChangeFiles';
import { writeChangelog } from '../changelog/writeChangelog';
import type { BumpInfo } from '../types/BumpInfo';
import type { BeachballOptions } from '../types/BeachballOptions';
import { callHook } from './callHook';
import { updatePackageJsons } from './updatePackageJsons';
import { updateLockFile } from './updateLockFile';

/**
 * Write the bump results to the filesystem:
 * update package.json files, update lock file, write changelogs, and delete change files.
 *
 * This should NOT mutate `bumpInfo`.
 * @param bumpInfo Bump info produced by `bumpInMemory` which already reflects in-memory bumps
 */
export async function performBump(bumpInfo: Readonly<BumpInfo>, options: BeachballOptions): Promise<void> {
  const { modifiedPackages, packageInfos, changeFileChangeInfos } = bumpInfo;

  await options.hooks?.repo?.prebump?.({ root: options.path, affectedPackages: [...modifiedPackages] });
  await callHook('prebump', modifiedPackages, packageInfos, options);

  updatePackageJsons(modifiedPackages, packageInfos);
  await updateLockFile(options);

  if (options.generateChangelog) {
    // Generate changelog
    await writeChangelog(bumpInfo, options);
  }

  // Unlink changelogs
  unlinkChangeFiles(changeFileChangeInfos, options);

  await callHook('postbump', modifiedPackages, packageInfos, options);
  await options.hooks?.repo?.postbump?.({ root: options.path, packageInfos, affectedPackages: [...modifiedPackages] });
}
