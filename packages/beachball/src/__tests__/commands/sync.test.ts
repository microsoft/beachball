import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { initMockLogs } from '@microsoft/beachball-test-utilities';
import { getCurrentHash } from 'workspace-tools';
import { initNpmMock } from '../../__fixtures__/mockNpm';
import { makePackageInfos, type PartialPackageInfos } from '../../__fixtures__/packageInfos';
import { setDependentVersions } from '../../bump/setDependentVersions';
import { updateLockFile } from '../../bump/updateLockFile';
import { updatePackageJsons } from '../../bump/updatePackageJsons';
import { sync } from '../../commands/sync';
import { getRemoteRefs } from '../../git/getRemoteRefs';
import { getDefaultOptions } from '../../options/getDefaultOptions';
import { getOptions } from '../../options/getOptions';
import type { BeachballOptions } from '../../types/BeachballOptions';

jest.mock('../../packageManager/npm');
jest.mock('../../bump/setDependentVersions');
jest.mock('../../bump/updateLockFile');
jest.mock('../../bump/updatePackageJsons');
jest.mock('../../git/getRemoteRefs');
jest.mock('workspace-tools', () => ({
  ...jest.requireActual<typeof import('workspace-tools')>('workspace-tools'),
  getCurrentHash: jest.fn(),
}));

describe('sync diagnostics', () => {
  const npmMock = initNpmMock();
  const logs = initMockLogs();
  const head = 'a'.repeat(40);
  const comparison = { head, remote: 'origin', branch: 'main', remoteHead: head };

  beforeEach(() => {
    jest.mocked(getCurrentHash).mockReturnValue(head);
    jest.mocked(getRemoteRefs).mockResolvedValue({ 'refs/heads/main': head });
    jest.mocked(setDependentVersions).mockReturnValue({});
  });
  afterEach(() => {
    jest.clearAllMocks();
  });

  /** Run with real package/registry helpers and mocked mutation and remote boundaries. */
  async function runSync(
    packages: PartialPackageInfos,
    overrides: Partial<BeachballOptions> = {},
    scoped = Object.keys(packages)
  ) {
    const options = {
      ...getDefaultOptions(),
      command: 'sync',
      branch: 'origin/main',
      registry: 'https://fake',
      dryRun: true,
      ...overrides,
    };
    const originalPackageInfos = makePackageInfos(packages);
    const before = structuredClone(originalPackageInfos);
    await sync(options, { originalPackageInfos, scopedPackages: new Set(scoped) });
    if (options.dryRun) {
      expect(originalPackageInfos).toEqual(before);
      expect(setDependentVersions).not.toHaveBeenCalled();
      expect(updatePackageJsons).not.toHaveBeenCalled();
      expect(updateLockFile).not.toHaveBeenCalled();
    }
    return originalPackageInfos;
  }

  it('reports only sync changes and missing versions within scope', async () => {
    npmMock.setRegistryData({
      foo: { versions: ['2.0.0'] },
      same: { versions: ['1.0.0'] },
      newer: { versions: ['2.0.0'] },
      missingTag: { versions: ['1.0.0'] },
    });

    await runSync(
      {
        foo: {},
        same: { dependencies: { foo: '^1.0.0' } },
        newer: { version: '3.0.0' },
        newPackage: {},
        missingTag: { beachball: { tag: 'beta' } },
        privatePackage: { private: true },
        excluded: {},
      },
      {},
      ['foo', 'same', 'newer', 'newPackage', 'missingTag', 'privatePackage']
    );

    expect(logs.getMockLines('all')).toMatchInlineSnapshot(`
      "[log] Getting versions from registry for 5 package(s)...
      [log] Package versions to sync:
        foo: 1.0.0 -> 2.0.0 (tag: latest)
      [log] No published version for the selected npm dist-tag:
        missingTag@1.0.0 (tag: beta)
        newPackage@1.0.0 (tag: latest)"
    `);
    expect(npmMock.mockFetch).toHaveBeenCalledTimes(5);
    expect(getRemoteRefs).toHaveBeenCalledWith(['refs/heads/main'], expect.anything());
  });

  it.each([false, true])('emits exact JSON for forced=%s without listing equal versions', async forceVersions => {
    npmMock.setRegistryData({ foo: { versions: ['1.0.0'] }, same: { versions: ['1.0.0'] } });
    await runSync({ foo: { version: '2.0.0' }, same: {} }, { json: true, verbose: true, forceVersions });

    expect(logs.mocks.log).toHaveBeenCalledTimes(1);
    expect(JSON.parse(logs.getMockLines('log'))).toEqual({
      comparison,
      changes: forceVersions
        ? [{ name: 'foo', localVersion: '2.0.0', publishedVersion: '1.0.0', distTag: 'latest' }]
        : [],
      missingVersions: [],
      warnings: [],
    });
    expect(logs.getMockLines('error')).toBe('Getting versions from registry for 2 package(s)...');
  });

  it('prints a warning when HEAD differs from the remote target', async () => {
    const remoteHead = 'b'.repeat(40);
    jest.mocked(getRemoteRefs).mockResolvedValueOnce({ 'refs/heads/main': remoteHead });
    await runSync({});

    expect(logs.getMockLines('all')).toBe(
      '[log] Getting versions from registry for 0 package(s)...\n' +
        `[warn] [WARN] HEAD (${head}) differs from origin/main (${remoteHead}). Comparing working-tree package versions.\n` +
        '[log] No package versions need syncing.'
    );
  });

  it('checks published-version custom tags even for unchanged packages, deduplicating shared tags', async () => {
    npmMock.setRegistryData({
      foo: { versions: ['2.0.0'] },
      same: { versions: ['1.0.0'] },
      skipped: { versions: ['1.0.0'] },
      empty: { versions: ['1.0.0'] },
    });
    const remoteHead = 'b'.repeat(40);
    jest.mocked(getRemoteRefs).mockResolvedValue({
      'refs/heads/main': remoteHead,
      'refs/tags/foo_v2.0.0': head,
    });

    await runSync(
      { foo: {}, same: {}, skipped: {}, empty: {}, newPackage: {} },
      {
        json: true,
        checkTags: true,
        gitTags: false,
        getGitTag: (pkg, defaultTag) =>
          pkg.name === 'skipped' ? null : pkg.name === 'empty' ? [] : [defaultTag, 'shared'],
      }
    );

    expect(JSON.parse(logs.getMockLines('log'))).toEqual({
      comparison: { ...comparison, remoteHead },
      changes: [{ name: 'foo', localVersion: '1.0.0', publishedVersion: '2.0.0', distTag: 'latest' }],
      missingVersions: [{ name: 'newPackage', localVersion: '1.0.0', distTag: 'latest' }],
      missingTags: ['same_v1.0.0', 'shared'],
      warnings: [
        {
          code: 'head-out-of-sync',
          message: `HEAD (${head}) differs from origin/main (${remoteHead}). Comparing working-tree package versions.`,
        },
      ],
    });
    expect(getRemoteRefs).toHaveBeenCalledTimes(1);
    expect(getRemoteRefs).toHaveBeenCalledWith(['refs/heads/main', 'refs/tags/*'], expect.anything());
  });

  it('checks tags independently while retaining forced sync and dependent updates', async () => {
    npmMock.setRegistryData({ foo: { versions: ['1.0.0'] } });
    await runSync({ foo: {} }, { dryRun: false, checkTags: true, forceVersions: true });

    expect(getRemoteRefs).toHaveBeenCalledWith(['refs/tags/*'], expect.anything());
    expect(getCurrentHash).not.toHaveBeenCalled();
    expect(setDependentVersions).toHaveBeenCalledWith({
      bumpInfo: {
        packageInfos: makePackageInfos({ foo: {} }),
        scopedPackages: new Set(['foo']),
        modifiedPackages: new Set(['foo']),
      },
      options: expect.anything(),
      skipImplicitBumps: true,
    });
    expect(updatePackageJsons).toHaveBeenCalledTimes(1);
    expect(updateLockFile).toHaveBeenCalledTimes(1);
    expect(logs.getMockLines('all')).toMatchInlineSnapshot(`
      "[log] Getting versions from registry for 1 package(s)...
      [log] Missing git tags on "origin":
        foo_v1.0.0
      [log] There is a newer version of "foo@1.0.0". Syncing to the published version 1.0.0"
    `);
  });

  it.each([false, true])('does not query tags when no tags are expected (dryRun=%s)', async dryRun => {
    npmMock.setRegistryData({ foo: { versions: ['1.0.0'] } });
    await runSync({ foo: { beachball: { gitTags: false } } }, { dryRun, checkTags: true });
    expect(jest.mocked(getRemoteRefs).mock.calls.map(([patterns]) => patterns)).toEqual(
      dryRun ? [['refs/heads/main']] : []
    );
  });

  it('keeps plain sync free of new remote queries', async () => {
    await runSync({ foo: {} }, { dryRun: false });
    expect(getRemoteRefs).not.toHaveBeenCalled();
  });

  it('allows version-only dry runs with fetching disabled', async () => {
    npmMock.setRegistryData({ foo: { versions: ['2.0.0'] } });
    await runSync({ foo: {} }, { json: true, fetch: false });
    expect(JSON.parse(logs.getMockLines('log'))).toEqual({
      comparison,
      changes: [{ name: 'foo', localVersion: '1.0.0', distTag: 'latest', publishedVersion: '2.0.0' }],
      missingVersions: [],
      warnings: [],
    });
    expect(getRemoteRefs).toHaveBeenCalledWith(['refs/heads/main'], expect.anything());
  });

  it.each(['remote-failure', 'missing-branch', 'missing-head'] as const)(
    'does not render a successful JSON report or apply repairs on %s',
    async failure => {
      if (failure === 'remote-failure') {
        jest.mocked(getRemoteRefs).mockRejectedValueOnce(new Error('remote failed'));
      } else if (failure === 'missing-branch') {
        jest.mocked(getRemoteRefs).mockResolvedValueOnce({});
      } else {
        jest.mocked(getCurrentHash).mockReturnValueOnce('');
      }
      await expect(runSync({ foo: {} }, { json: true })).rejects.toThrow(
        failure === 'remote-failure' ? 'remote failed' : failure === 'missing-branch' ? 'does not exist' : 'HEAD'
      );
      expect(logs.getMockLines('log')).toBe('');
      expect(updatePackageJsons).not.toHaveBeenCalled();
      expect(updateLockFile).not.toHaveBeenCalled();
    }
  );

  it.each([
    { local: 'invalid', published: '1.0.0' },
    { local: '1.0.0', published: 'invalid' },
  ])('rejects invalid versions $local / $published', async ({ local, published }) => {
    npmMock.mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({ name: 'foo', version: published })));
    await expect(runSync({ foo: { version: local } }, { json: true })).rejects.toThrow('Invalid version');
    expect(logs.getMockLines('log')).toBe('');
  });

  it('does not confuse registry errors with missing versions', async () => {
    npmMock.mockFetch.mockResolvedValueOnce(new Response(undefined, { status: 400 }));
    await expect(runSync({ foo: {} }, { json: true })).rejects.toThrow('400');
    expect(logs.getMockLines('log')).toBe('');
  });

  it('does not apply repairs if an independent tag check fails', async () => {
    npmMock.setRegistryData({ foo: { versions: ['2.0.0'] } });
    jest.mocked(getRemoteRefs).mockRejectedValueOnce(new Error('remote failed'));
    await expect(runSync({ foo: {} }, { dryRun: false, checkTags: true })).rejects.toThrow('remote failed');
    expect(setDependentVersions).not.toHaveBeenCalled();
    expect(updatePackageJsons).not.toHaveBeenCalled();
    expect(updateLockFile).not.toHaveBeenCalled();
  });

  it('rejects JSON without a dry run before looking up versions', async () => {
    await expect(runSync({ foo: {} }, { json: true, dryRun: false })).rejects.toThrow('--json requires --dry-run');
    expect(npmMock.mockFetch).not.toHaveBeenCalled();
    expect(getRemoteRefs).not.toHaveBeenCalled();
    expect(updatePackageJsons).not.toHaveBeenCalled();
  });

  it.each([
    { source: 'CLI', extraArgv: ['--dry-run', '--json', '--no-fetch'], repoOptions: {} },
    { source: 'config', extraArgv: [], repoOptions: { fetch: false } },
  ])('rejects tag checks when fetching is disabled via $source', async ({ extraArgv, repoOptions }) => {
    const { options } = await getOptions({
      cwd: '',
      argv: ['node', 'beachball', 'sync', '--check-tags', ...extraArgv],
      env: {},
      testRepoOptions: repoOptions,
    });
    await expect(
      sync(options, { originalPackageInfos: makePackageInfos({ foo: {} }), scopedPackages: new Set(['foo']) })
    ).rejects.toThrow('--check-tags cannot be used with --no-fetch or fetch: false.');
    expect(logs.getMockLines('all')).toBe('');
    expect(npmMock.mockFetch).not.toHaveBeenCalled();
    expect(npmMock.mock).not.toHaveBeenCalled();
    expect(getRemoteRefs).not.toHaveBeenCalled();
    expect(setDependentVersions).not.toHaveBeenCalled();
    expect(updatePackageJsons).not.toHaveBeenCalled();
    expect(updateLockFile).not.toHaveBeenCalled();
  });

  it('lets --fetch override configured fetch: false for tag checks', async () => {
    npmMock.setRegistryData({ foo: { versions: ['2.0.0'] } });
    const { options } = await getOptions({
      cwd: '',
      argv: ['node', 'beachball', 'sync', '--dry-run', '--json', '--check-tags', '--fetch'],
      env: {},
      testRepoOptions: { branch: 'origin/main', fetch: false },
    });
    await runSync({ foo: {} }, options);
    expect(JSON.parse(logs.getMockLines('log'))).toEqual({
      comparison,
      changes: [{ name: 'foo', localVersion: '1.0.0', distTag: 'latest', publishedVersion: '2.0.0' }],
      missingVersions: [],
      missingTags: ['foo_v2.0.0'],
      warnings: [],
    });
    expect(getRemoteRefs).toHaveBeenCalledWith(['refs/heads/main', 'refs/tags/*'], expect.anything());
  });
});
