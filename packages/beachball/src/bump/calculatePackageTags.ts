import type { BeachballOptions } from '../types/BeachballOptions';
import type { BumpInfo, PackageTag } from '../types/BumpInfo';
import { getPackageOption } from '../options/getPackageOption';
import { getPackagesToPublish } from '../publish/getPackagesToPublish';
import type { PackageInfo } from '../types/PackageInfo';

/** Get a standardized package version git tag: `${name}_v${version}` */
export function generateTag(name: string, version: string): string {
  return `${name}_v${version}`;
}

/** Calculate one package's tags, without filtering by whether it's being bumped. */
export function getPackageTags(
  packageInfo: PackageInfo,
  options: Pick<BeachballOptions, 'gitTags' | 'getGitTag'>
): PackageTag[] | undefined {
  const defaultTag = generateTag(packageInfo.name, packageInfo.version);
  if (options.getGitTag) {
    const customTags = options.getGitTag(packageInfo, defaultTag);
    const tags = typeof customTags === 'string' ? (customTags ? [customTags] : []) : customTags;
    return tags?.length ? tags.map(tag => (tag === defaultTag ? { tag } : { tag, isCustom: true })) : undefined;
  }
  return getPackageOption('gitTags', packageInfo, options) ? [{ tag: defaultTag }] : undefined;
}

/**
 * Calculate the git tag(s) that will be created for each package in `bumpInfo.packageInfos`,
 * based on `gitTags`/`getGitTag` options and per-package overrides.
 *
 * See `BumpInfo['packageTags']` for return value info.
 */
export function calculatePackageTags(
  bumpInfo: Pick<BumpInfo, 'modifiedPackages' | 'packageInfos' | 'calculatedChangeTypes' | 'scopedPackages'>,
  options: Pick<BeachballOptions, 'gitTags' | 'getGitTag'>
): BumpInfo['packageTags'] {
  const { packageInfos } = bumpInfo;

  const packageTags: { [pkgName: string]: PackageTag[] | undefined } = {};
  // Only generate tags for the packages that are being bumped.
  // For this step, ignore shouldPublish=false.
  const packagesToPublish = getPackagesToPublish(bumpInfo, { ignoreShouldPublish: true });

  for (const pkgName of packagesToPublish) {
    const tags = getPackageTags(packageInfos[pkgName], options);
    if (tags) {
      packageTags[pkgName] = tags;
    }
  }

  return packageTags;
}
