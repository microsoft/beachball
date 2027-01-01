import { getMaxChangeType } from '../changefile/changeTypes';
import { getPackageOption } from '../options/getPackageOption';
import type { BeachballOptions } from '../types/BeachballOptions';
import type { BumpInfo, PackageDependents } from '../types/BumpInfo';
import type { ChangeFileInfo, ChangeType } from '../types/ChangeInfo';

/**
 * Apply `dependentChangeType` bumps (propagating through groups) and respecting `disallowedChangeTypes`
 * from repo, group, and package settings. This is only called if `bumpDeps` is true.
 *
 * **This function is extremely performance-sensitive in huge monorepos, so small optimizations matter.**
 *
 * The algorithm is an iterative graph traversal:
 * - One root entry: `change.packageName` with `change.dependentChangeType`
 * - For each parent in `dependents`:
 *   - Update its `calculatedChangeTypes` entry to `max(current value, change.dependentChangeType)`
 *   - Enqueue all of its dependents (if not already seen)
 * - If the package is part of a group, enqueue all packages in the group (if not already seen)
 *
 * Preconditions:
 * - `bumpInfo.calculatedChangeTypes` includes:
 *   - For non-grouped packages that have changed, the highest allowed change type from any change file
 *   - For each grouped package where anything in the group has changed, the highest allowed
 *     change type from any change file in the group
 *
 * What it mutates:
 * - `bumpInfo.calculatedChangeTypes`: update change type for package and dependents
 * - all dependents' change types as part of a group update
 * - less likely: the root package *might* be re-enqueued due to group membership and have its
 *   change type updated
 */
export function updateRelatedChangeType(params: {
  change: ChangeFileInfo;
  bumpInfo: Pick<BumpInfo, 'calculatedChangeTypes' | 'packageGroups' | 'packageInfos'>;
  dependents: PackageDependents;
  options: Pick<BeachballOptions, 'disallowedChangeTypes'>;
  /** Cached package name to group name mapping for quick lookup */
  packageToGroup: Record<string, string>;
}): void {
  const { change, bumpInfo, dependents, packageToGroup } = params;
  const { calculatedChangeTypes, packageGroups, packageInfos } = bumpInfo;

  // Get the user-specified dependentChangeType (rare) or use the default.
  const changeDependentChangeType = change.dependentChangeType ?? (change.type === 'none' ? 'none' : 'patch');

  // If dependentChangeType is none or invalid, there's nothing to do.
  if (getMaxChangeType([changeDependentChangeType]) === 'none') {
    return;
  }

  // Enqueue the first package.
  // WARNING: This part of the bump algorithm is a performance bottleneck, so it's important to bail early
  // whenever possible, and to use `seen` to reduce queue insertion.
  // https://github.com/microsoft/beachball/pull/1042
  type SeenKey = `${string}#${ChangeType}#${ChangeType}`;
  const seen = new Set<SeenKey>();
  const seenGroups = new Set<SeenKey>();
  const queue: Array<{ subjectPackage: string; changeType: ChangeType; dependentChangeType: ChangeType }> = [
    {
      subjectPackage: change.packageName,
      changeType: changeDependentChangeType,
      dependentChangeType: changeDependentChangeType,
    },
  ];
  const startKey: SeenKey = `${change.packageName}#${changeDependentChangeType}#${changeDependentChangeType}`;

  while (queue.length > 0) {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const { subjectPackage, changeType, dependentChangeType } = queue.shift()!;
    const queueKey: SeenKey = `${subjectPackage}#${changeType}#${dependentChangeType}`;

    // Step 1. Update change type of the subjectPackage according to changeType if needed.
    // Also update members of its group if applicable.
    // (Skip the initial package since dependentChangeType doesn't apply there.)
    if (queueKey !== startKey) {
      const groupName = packageToGroup[subjectPackage];
      const group = groupName ? packageGroups[groupName] : undefined;

      const oldType = calculatedChangeTypes[subjectPackage];
      const allowedDependentChangeType = (calculatedChangeTypes[subjectPackage] = getMaxChangeType(
        [oldType, changeType],
        // Group disallowedChangeTypes take precedence (actually validation verifies both can't be set)
        // TODO: it's probably better to just save the disallowedChangeTypes with each grouped package during setup?
        group?.disallowedChangeTypes === null
          ? null
          : group?.disallowedChangeTypes ||
              getPackageOption('disallowedChangeTypes', packageInfos[subjectPackage], params.options)
      ));

      if (allowedDependentChangeType === oldType) {
        // We didn't change this type, so keep going.
        continue;
      }

      // If this package is in a group, enqueue other packages in the group with
      // allowedDependentChangeType, since this is the valid type for the group members.
      // (Use an extra set tracking groups to avoid iterating over all member packages.)
      const groupKey = groupName
        ? (`${groupName}#${allowedDependentChangeType}#${dependentChangeType}` as const)
        : undefined;
      if (group && groupKey && !seenGroups.has(groupKey)) {
        seenGroups.add(groupKey);
        for (const packageNameInGroup of group.packageNames) {
          if (packageNameInGroup === subjectPackage) {
            continue;
          }
          const key: SeenKey = `${packageNameInGroup}#${allowedDependentChangeType}#${dependentChangeType}`;
          if (!seen.has(key)) {
            seen.add(key);
            queue.push({
              subjectPackage: packageNameInGroup,
              changeType: allowedDependentChangeType,
              dependentChangeType,
            });
          }
        }
      }
    }

    // Step 2. For all dependent packages of the current subjectPackage, place in queue to be
    // updated to the original dependentChangeType.
    for (const dependentPackage of dependents[subjectPackage] || []) {
      const key: SeenKey = `${dependentPackage}#${dependentChangeType}#${dependentChangeType}`;
      if (!seen.has(key)) {
        seen.add(key);
        queue.push({ subjectPackage: dependentPackage, changeType: dependentChangeType, dependentChangeType });
      }
    }
  }
}
