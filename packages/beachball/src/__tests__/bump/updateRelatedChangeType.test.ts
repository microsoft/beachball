import { describe, expect, it } from '@jest/globals';
import { makePackageInfos, type PartialPackageInfos } from '../../__fixtures__/packageInfos';
import { getDependentsForPackages } from '../../bump/getDependentsForPackages';
import { updateRelatedChangeType } from '../../bump/updateRelatedChangeType';
import type { BeachballOptions } from '../../types/BeachballOptions';
import type { ChangeFileInfo, ChangeInfo, ChangeType } from '../../types/ChangeInfo';
import type { PackageGroups } from '../../types/PackageInfo';

type RelatedChangeTypeParams = Omit<Parameters<typeof updateRelatedChangeType>[0], 'change'>;

describe('updateRelatedChangeType', () => {
  function getChange(change: Pick<ChangeInfo, 'packageName' | 'type' | 'dependentChangeType'>): ChangeFileInfo {
    return {
      ...change,
      comment: 'test comment',
      commit: '0xdeadbeef',
      email: 'test@dev.com',
    };
  }

  /**
   * Call `updateRelatedChangeType` for `change`.
   * Returns the updated bump info.
   */
  function callUpdateRelatedChangeType(options: {
    change: Pick<ChangeInfo, 'packageName' | 'type' | 'dependentChangeType'>;
    /**
     * All the packages used in this fixture, including any per-package beachball options.
     * Must include any dependencies (all versions are 1.0.0).
     */
    packages: PartialPackageInfos;
    /** Repo disallowed change types */
    options?: Pick<BeachballOptions, 'disallowedChangeTypes'>;
    /**
     * Initial calculated change types before updates. This is **required** if `packageGroups`
     * is specified (since the initial calculation is complex) but otherwise a default can be
     * calculated from `change`.
     */
    calculatedChangeTypes?: { [packageName: string]: ChangeType };
    packageGroups?: PackageGroups;
  }) {
    const { packages, packageGroups } = options;

    if (packageGroups && !options.calculatedChangeTypes) {
      throw new Error('calculatedChangeTypes must be specified if packageGroups is used');
    }

    const change = getChange(options.change);

    const packageInfos = makePackageInfos(packages);
    const packageToGroup: Record<string, string> = {};
    if (packageGroups) {
      for (const [groupName, group] of Object.entries(packageGroups)) {
        for (const packageName of group.packageNames) {
          packageToGroup[packageName] = groupName;
        }
      }
    }

    const params: RelatedChangeTypeParams = {
      bumpInfo: {
        calculatedChangeTypes: options.calculatedChangeTypes || { [change.packageName]: change.type },
        packageInfos,
        packageGroups: packageGroups || {},
      },
      options: { disallowedChangeTypes: null, ...options.options },
      // Dependents are confusing to reason about directly (or specify in fixtures) since they're
      // backwards from dependencies, so just reuse the actual helper that calculates them
      dependents: getDependentsForPackages({ packageInfos, scopedPackages: new Set(Object.keys(packageInfos)) }),
      packageToGroup,
    };

    updateRelatedChangeType({ change, ...params });

    return params;
  }

  it.each([
    { type: 'patch' as const, expected: { dep: 'patch', consumer: 'patch' } },
    { type: 'none' as const, expected: { dep: 'none' } },
  ])('defaults omitted dependentChangeType for a $type change', ({ type, expected }) => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      change: { packageName: 'dep', type },
      packages: {
        dep: {},
        consumer: { dependencies: { dep: '1.0.0' } },
      },
    });

    expect(bumpInfo.calculatedChangeTypes).toEqual(expected);
  });

  it('should bump dependent packages according to the dependentChangeTypes', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      change: { packageName: 'foo', type: 'patch', dependentChangeType: 'minor' },
      packages: {
        bar: { dependencies: { foo: '1.0.0' } },
        foo: {},
      },
    });

    expect(bumpInfo.calculatedChangeTypes).toEqual({
      foo: 'patch',
      bar: 'minor',
    });
  });

  it("respects bumped dependent package's own change type if higher than dependentChangeType", () => {
    // bar depends on foo, so it would be bumped with patch from there,
    // but its own change type major takes precedence
    const barChange = { packageName: 'bar', type: 'major', dependentChangeType: 'minor' } as const;
    const fooChange = { packageName: 'foo', type: 'patch', dependentChangeType: 'minor' } as const;
    const params = callUpdateRelatedChangeType({
      change: barChange,
      calculatedChangeTypes: { foo: 'patch', bar: 'major' },
      packages: {
        app: { dependencies: { bar: '1.0.0' } },
        bar: { dependencies: { foo: '1.0.0' } },
        foo: {},
      },
    });

    // after bump for bar
    expect(params.bumpInfo.calculatedChangeTypes).toEqual({ foo: 'patch', bar: 'major', app: 'minor' });

    updateRelatedChangeType({ ...params, change: getChange(fooChange) });
    // after bump for foo, bar is not downgraded
    expect(params.bumpInfo.calculatedChangeTypes).toEqual({ foo: 'patch', bar: 'major', app: 'minor' });
  });

  it('should bump dependent packages according to the change.dependentChangeType and respect updates', () => {
    // Initially bump foo dependents as patch, then bump them again as minor
    const fooPatch = { packageName: 'foo', type: 'patch', dependentChangeType: 'patch' } as const;
    const fooMinor = { packageName: 'foo', type: 'patch', dependentChangeType: 'minor' } as const;
    const params = callUpdateRelatedChangeType({
      change: fooPatch,
      // Suppose there was some other change file for baz that was already processed
      calculatedChangeTypes: { foo: 'patch', baz: 'minor' },
      packages: {
        app: { dependencies: { bar: '1.0.0' } },
        bar: { dependencies: { foo: '1.0.0', baz: '2.0.0' } },
        baz: {},
        foo: {},
      },
    });

    // The change propagates from foo -> bar -> app
    expect(params.bumpInfo.calculatedChangeTypes).toEqual({ foo: 'patch', baz: 'minor', bar: 'patch', app: 'patch' });

    // Bump again with dependentChangeType: minor -> bar and app get minor
    updateRelatedChangeType({ ...params, change: getChange(fooMinor) });
    expect(params.bumpInfo.calculatedChangeTypes).toEqual({ foo: 'patch', baz: 'minor', bar: 'minor', app: 'minor' });
  });

  it('bumps all grouped packages, if a dependency was bumped and group was not previously bumped', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      change: { packageName: 'dep', type: 'major', dependentChangeType: 'minor' },
      calculatedChangeTypes: { dep: 'major' },
      packages: {
        foo: { dependencies: { dep: '1.0.0' } },
        bar: {},
        dep: {},
      },
      packageGroups: { grp: { packageNames: ['foo', 'bar'], disallowedChangeTypes: null } },
    });

    expect(bumpInfo.calculatedChangeTypes).toEqual({
      dep: 'major',
      foo: 'minor',
      bar: 'minor',
    });
  });

  // bumpInPlace sets calculatedChangeTypes for all packages in a group to the same type.
  // So the meaningful thing to test is that a bump of a dependency *outside* the group
  // propagates in to bump the group.
  it('bumps all grouped packages, if a dependency was bumped and group had lower bump type', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      packageGroups: { grp: { packageNames: ['foo', 'bar'], disallowedChangeTypes: null } },
      // Suppose there was some additional change file that already patch bumped the group packages
      calculatedChangeTypes: { foo: 'patch', bar: 'patch', dep: 'major' },
      // Bumping this dep of the group should bump the group
      change: { packageName: 'dep', type: 'major', dependentChangeType: 'minor' },
      packages: {
        foo: { dependencies: { dep: '1.0.0' } },
        bar: {},
        dep: {},
        unrelated: {},
      },
    });

    expect(bumpInfo.calculatedChangeTypes).toEqual({
      foo: 'minor',
      bar: 'minor',
      dep: 'major',
    });
  });

  it('should bump dependent package, if a dependency was in a group', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      packages: {
        foo: {},
        bar: { dependencies: { dep: '1.0.0' } },
        dep: {},
        app: { dependencies: { foo: '1.0.0' } },
      },
      packageGroups: { grp: { packageNames: ['foo', 'bar'], disallowedChangeTypes: null } },
      calculatedChangeTypes: { dep: 'patch' },
      change: { packageName: 'dep', type: 'patch', dependentChangeType: 'minor' },
    });

    expect(bumpInfo.calculatedChangeTypes).toEqual({
      foo: 'minor',
      bar: 'minor',
      app: 'minor',
      dep: 'patch',
    });
  });

  it('should propagate dependent change type across group', () => {
    const mergeStylesChange = { packageName: 'mergeStyles', type: 'patch', dependentChangeType: 'minor' } as const;
    const datetimeUtilsChange = { packageName: 'datetimeUtils', type: 'patch', dependentChangeType: 'patch' } as const;
    const params = callUpdateRelatedChangeType({
      packages: {
        styling: { dependencies: { mergeStyles: '1.0.0' } },
        utils: {},
        mergeStyles: {},
        foo: {},
        bar: { dependencies: { styling: '1.0.0', utils: '1.0.0' } },
        datetime: { dependencies: { bar: '1.0.0', datetimeUtils: '1.0.0' } },
        datetimeUtils: {},
      },
      packageGroups: { grp: { packageNames: ['foo', 'bar'], disallowedChangeTypes: null } },
      change: mergeStylesChange,
      calculatedChangeTypes: { mergeStyles: 'patch', datetimeUtils: 'patch' },
    });

    expect(params.bumpInfo.calculatedChangeTypes).toEqual({
      foo: 'minor',
      bar: 'minor',
      datetime: 'minor',
      styling: 'minor',
      mergeStyles: 'patch',
      datetimeUtils: 'patch',
    });

    // bump again with dependentChangeType patch -> stays as higher type minor
    updateRelatedChangeType({ ...params, change: getChange(datetimeUtilsChange) });
    expect(params.bumpInfo.calculatedChangeTypes).toEqual({
      foo: 'minor',
      bar: 'minor',
      datetime: 'minor',
      styling: 'minor',
      mergeStyles: 'patch',
      datetimeUtils: 'patch',
    });
  });

  it('respects repo disallowed change type', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      change: { packageName: 'bar', type: 'major', dependentChangeType: 'minor' },
      packages: {
        bar: {},
        foo: { dependencies: { bar: '1.0.0' } },
      },
      options: { disallowedChangeTypes: ['major', 'minor'] },
    });

    expect(bumpInfo.calculatedChangeTypes).toEqual({
      bar: 'major',
      foo: 'patch',
    });
  });

  it('respects package disallowed change type', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      change: { packageName: 'bar', type: 'major', dependentChangeType: 'minor' },
      packages: {
        bar: {},
        foo: {
          dependencies: { bar: '1.0.0' },
          beachball: { disallowedChangeTypes: ['minor', 'major'] },
        },
      },
    });

    expect(bumpInfo.calculatedChangeTypes).toEqual({
      bar: 'major',
      foo: 'patch',
    });
  });

  it('keeps prerelease dependent fallback in the prerelease lane', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      change: { packageName: 'dep', type: 'premajor', dependentChangeType: 'premajor' },
      packages: {
        dep: {},
        consumer: {
          dependencies: { dep: '1.0.0' },
          beachball: { disallowedChangeTypes: ['premajor', 'preminor'] },
        },
      },
    });

    expect(bumpInfo.calculatedChangeTypes).toEqual({
      dep: 'premajor',
      consumer: 'prepatch',
    });
  });

  it('respects disallowed change type from group', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      change: { packageName: 'dep', type: 'major', dependentChangeType: 'minor' },
      calculatedChangeTypes: { dep: 'major' },
      packages: {
        foo: { dependencies: { dep: '1.0.0' } },
        bar: {},
        dep: {},
      },
      packageGroups: { grp: { packageNames: ['foo', 'bar'], disallowedChangeTypes: ['major', 'minor'] } },
    });

    expect(bumpInfo.calculatedChangeTypes).toEqual({
      dep: 'major',
      foo: 'patch',
      bar: 'patch',
    });
  });

  it.each<{ dependentChangeType: ChangeType; groupChangeType: ChangeType }>([
    { dependentChangeType: 'minor', groupChangeType: 'patch' },
    { dependentChangeType: 'premajor', groupChangeType: 'preminor' },
  ])(
    'propagates original dependentChangeType $dependentChangeType past a group with disallowed $dependentChangeType',
    ({ dependentChangeType, groupChangeType }) => {
      const { bumpInfo } = callUpdateRelatedChangeType({
        change: { packageName: 'dep', type: 'major', dependentChangeType },
        calculatedChangeTypes: { dep: 'major' },
        packages: {
          dep: {},
          foo: { dependencies: { dep: '1.0.0' } },
          bar: {},
          app: { dependencies: { bar: '1.0.0' } },
        },
        packageGroups: { grp: { packageNames: ['foo', 'bar'], disallowedChangeTypes: [dependentChangeType] } },
      });

      expect(bumpInfo.calculatedChangeTypes).toEqual({
        dep: 'major',
        foo: groupChangeType,
        bar: groupChangeType,
        app: dependentChangeType,
      });
    }
  );

  it('does not bump any dependents when dependentChangeType is none', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      change: { packageName: 'dep', type: 'major', dependentChangeType: 'none' },
      packages: {
        dep: {},
        a: { dependencies: { dep: '1.0.0' } },
        b: { dependencies: { a: '1.0.0' } },
      },
    });

    expect(bumpInfo.calculatedChangeTypes).toEqual({
      dep: 'major',
    });
  });

  it('does not propagate when dependent already has a higher calculated change type', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      change: { packageName: 'dep', type: 'patch', dependentChangeType: 'minor' },
      calculatedChangeTypes: { dep: 'patch', foo: 'major' },
      packages: {
        dep: {},
        foo: { dependencies: { dep: '1.0.0' } },
        app: { dependencies: { foo: '1.0.0' } },
      },
    });

    // foo already has 'major' which is higher than 'minor', so propagation stops.
    // app should NOT be bumped since foo's type didn't increase.
    expect(bumpInfo.calculatedChangeTypes).toEqual({
      dep: 'patch',
      foo: 'major',
    });
  });

  it('bumps package with devDependency or peerDependency on the changed package', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      change: { packageName: 'dep', type: 'minor', dependentChangeType: 'patch' },
      packages: {
        dep: {},
        consumer: { devDependencies: { dep: '1.0.0' } },
        peerConsumer: { peerDependencies: { dep: '1.0.0' } },
      },
    });

    expect(bumpInfo.calculatedChangeTypes).toEqual({
      dep: 'minor',
      consumer: 'patch',
      peerConsumer: 'patch',
    });
  });

  it('bumps converging dependent through diamond dependency graph', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      change: { packageName: 'dep', type: 'patch', dependentChangeType: 'minor' },
      packages: {
        dep: {},
        a: { dependencies: { dep: '1.0.0' } },
        b: { dependencies: { dep: '1.0.0' } },
        app: { dependencies: { a: '1.0.0', b: '1.0.0' } },
      },
    });

    expect(bumpInfo.calculatedChangeTypes).toEqual({
      dep: 'patch',
      a: 'minor',
      b: 'minor',
      app: 'minor',
    });
  });

  it('propagates dependentChangeType through a deep chain', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      change: { packageName: 'dep', type: 'patch', dependentChangeType: 'minor' },
      packages: {
        dep: {},
        c1: { dependencies: { dep: '1.0.0' } },
        c2: { dependencies: { c1: '1.0.0' } },
        c3: { dependencies: { c2: '1.0.0' } },
        leaf: { dependencies: { c3: '1.0.0' } },
      },
    });

    expect(bumpInfo.calculatedChangeTypes).toEqual({
      dep: 'patch',
      c1: 'minor',
      c2: 'minor',
      c3: 'minor',
      leaf: 'minor',
    });
  });

  it('propagates original dependentChangeType past a package with disallowedChangeTypes', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      change: { packageName: 'dep', type: 'major', dependentChangeType: 'minor' },
      packages: {
        dep: {},
        a: {
          dependencies: { dep: '1.0.0' },
          beachball: { disallowedChangeTypes: ['minor'] },
        },
        b: { dependencies: { a: '1.0.0' } },
      },
    });

    // 'a' gets patch because minor is disallowed for it.
    // 'b' gets minor (not patch) because the original dependentChangeType propagates,
    // not the downgraded type.
    expect(bumpInfo.calculatedChangeTypes).toEqual({
      dep: 'major',
      a: 'patch',
      b: 'minor',
    });
  });

  it('package disallowedChangeTypes null overrides repo disallowedChangeTypes', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      change: { packageName: 'dep', type: 'major', dependentChangeType: 'minor' },
      packages: {
        dep: {},
        foo: {
          dependencies: { dep: '1.0.0' },
          beachball: { disallowedChangeTypes: null },
        },
        bar: { dependencies: { dep: '1.0.0' } },
      },
      options: { disallowedChangeTypes: ['minor'] },
    });

    // foo explicitly sets disallowedChangeTypes to null, overriding the repo setting
    // bar inherits the repo's disallowedChangeTypes
    expect(bumpInfo.calculatedChangeTypes).toEqual({
      dep: 'major',
      foo: 'minor',
      bar: 'patch',
    });
  });

  it('bumps second group when first group member depends on second group member', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      change: { packageName: 'dep', type: 'patch', dependentChangeType: 'minor' },
      calculatedChangeTypes: { dep: 'patch' },
      packages: {
        dep: {},
        g1a: { dependencies: { dep: '1.0.0' } },
        g1b: {},
        g2a: { dependencies: { g1a: '1.0.0' } },
        g2b: {},
      },
      packageGroups: {
        grp1: { packageNames: ['g1a', 'g1b'], disallowedChangeTypes: null },
        grp2: { packageNames: ['g2a', 'g2b'], disallowedChangeTypes: null },
      },
    });

    expect(bumpInfo.calculatedChangeTypes).toEqual({
      dep: 'patch',
      g1a: 'minor',
      g1b: 'minor',
      g2a: 'minor',
      g2b: 'minor',
    });
  });

  it('does not re-bump group members of the changed package via dependentChangeType', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      change: { packageName: 'foo', type: 'patch', dependentChangeType: 'minor' },
      calculatedChangeTypes: { foo: 'patch', bar: 'patch' },
      packages: {
        foo: {},
        bar: {},
        external: { dependencies: { foo: '1.0.0' } },
      },
      packageGroups: { grp: { packageNames: ['foo', 'bar'], disallowedChangeTypes: null } },
    });

    // 'bar' stays at 'patch' — the startKey check skips group expansion for the initial package.
    // 'external' gets 'minor' because it depends on 'foo'.
    expect(bumpInfo.calculatedChangeTypes).toEqual({
      foo: 'patch',
      bar: 'patch',
      external: 'minor',
    });
  });

  it('keeps grouped dependents in the stable lane when major bumps are disallowed', () => {
    const { bumpInfo } = callUpdateRelatedChangeType({
      change: { packageName: 'dep', type: 'major', dependentChangeType: 'major' },
      calculatedChangeTypes: { dep: 'major', foo: 'patch', bar: 'patch' },
      packages: {
        dep: {},
        foo: { dependencies: { dep: '1.0.0' } },
        bar: { dependencies: { dep: '1.0.0' } },
      },
      packageGroups: { grp: { packageNames: ['foo', 'bar'], disallowedChangeTypes: ['major'] } },
    });

    expect(bumpInfo.calculatedChangeTypes).toEqual({
      dep: 'major',
      foo: 'minor',
      bar: 'minor',
    });
  });

  it.each<{ dependentChangeType: ChangeType; groupChangeType: ChangeType }>([
    { dependentChangeType: 'minor', groupChangeType: 'patch' },
    { dependentChangeType: 'premajor', groupChangeType: 'preminor' },
  ])(
    'keeps root and group consistent when $dependentChangeType falls back to $groupChangeType',
    ({ dependentChangeType, groupChangeType }) => {
      // Group expansion re-enqueues foo with the fallback type, giving it a different startKey.
      const { bumpInfo } = callUpdateRelatedChangeType({
        change: { packageName: 'foo', type: 'patch', dependentChangeType },
        calculatedChangeTypes: { foo: 'patch', bar: 'patch' },
        packages: {
          foo: {},
          bar: { dependencies: { foo: '1.0.0' } },
        },
        packageGroups: { grp: { packageNames: ['foo', 'bar'], disallowedChangeTypes: [dependentChangeType] } },
      });

      expect(bumpInfo.calculatedChangeTypes).toEqual({
        foo: groupChangeType,
        bar: groupChangeType,
      });
    }
  );
});
