import path from 'path';
import type { BeachballOptions } from '../types/BeachballOptions';
import type { PackageInfo, PackageInfos } from '../types/PackageInfo';
import { getPackageGraph } from '../monorepo/getPackageGraph';
import { PackageHooksOptions } from '../types/HooksOptions';

/**
 * Call a hook for each affected package. Does nothing if the hook is undefined.
 */
export async function callHook(
  hookName: 'prebump' | 'postbump' | 'prepublish' | 'postpublish',
  affectedPackages: string[] | Set<string>,
  packageInfos: PackageInfos,
  options: Pick<BeachballOptions, 'concurrency' | 'hooks'>
): Promise<void> {
  const { concurrency, hooks } = options;
  const oldHook = hooks?.[hookName];
  const hook = hooks?.packages?.[hookName];
  if (!hook && !oldHook) {
    return;
  }

  // Filter out nonexistent packages in case of theoretical race conditions or something
  affectedPackages = [...affectedPackages].filter(pkgName => pkgName in packageInfos);
  if (!affectedPackages.length) {
    return;
  }

  const callHookInternal = async (packageInfo: PackageInfo) => {
    const packageRoot = path.dirname(packageInfo.packageJsonPath);
    if (hook) {
      if (hookName === 'prebump') {
        await (hook as NonNullable<PackageHooksOptions['prebump']>)({ packageRoot });
      } else {
        await hook({ packageRoot, packageInfo });
      }
    }
    if (oldHook) {
      await oldHook(packageRoot, packageInfo.name, packageInfo.version, packageInfos);
    }
  };

  if (concurrency === 1) {
    for (const pkg of affectedPackages) {
      await callHookInternal(packageInfos[pkg]);
    }
  } else {
    // TODO: reuse the graph across hooks if possible (depends on if internal state is used)
    const packageGraph = getPackageGraph(affectedPackages, packageInfos, callHookInternal);

    await packageGraph.run({
      concurrency: concurrency,
      continue: false,
    });
  }
}
