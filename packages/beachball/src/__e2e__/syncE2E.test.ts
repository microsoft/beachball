import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { initMockLogs, removeTempDir } from '@microsoft/beachball-test-utilities';
import fs from 'node:fs';
import { defaultRemoteBranchName } from '../__fixtures__/gitDefaults';
import { initNpmMock } from '../__fixtures__/mockNpm';
import type { Repository } from '../__fixtures__/repository';
import { RepositoryFactory } from '../__fixtures__/repositoryFactory';
import { sync, type SyncCommandContext } from '../commands/sync';
import { getPackageInfos } from '../monorepo/getPackageInfos';
import { getScopedPackages } from '../monorepo/getScopedPackages';
import { getDefaultOptions } from '../options/getDefaultOptions';
import { getOptions } from '../options/getOptions';
import type { packagePublish } from '../packageManager/packagePublish';
import type { RepoOptions } from '../types/BeachballOptions';
import * as fetchModule from '../git/fetch';

// Spawning actual npm to run commands against a fake registry is extremely slow, so mock it for
// this test (packagePublish covers the more complete npm registry scenario).
//
// If an issue is found in the future that could only be caught by this test using real npm,
// a new test file with a real registry should be created to cover that specific scenario.
jest.mock('../packageManager/npm');

describe('sync command (e2e)', () => {
  const mockNpm = initNpmMock();
  const logs = initMockLogs();

  const tempDirs: string[] = [];
  let repositoryFactory: RepositoryFactory | undefined;
  let repo: Repository | undefined;

  const publishOptions: Parameters<typeof packagePublish>[1] = {
    ...getDefaultOptions(),
    registry: 'https://fake',
    retries: 3,
    path: '',
    npmReadConcurrency: 2,
  };

  async function getOptionsAndContext(repoOptions?: Partial<RepoOptions>, extraArgv: string[] = []) {
    const parsedOptions = await getOptions({
      cwd: repo!.rootPath,
      argv: ['node', 'beachball', 'sync', ...extraArgv],
      env: {},
      testRepoOptions: {
        ...publishOptions,
        branch: defaultRemoteBranchName,
        publish: false,
        bumpDeps: false,
        push: false,
        gitTags: false,
        access: 'public',
        bump: false,
        generateChangelog: false,
        ...repoOptions,
      },
    });
    const originalPackageInfos = getPackageInfos(parsedOptions);
    const context: SyncCommandContext = {
      originalPackageInfos,
      scopedPackages: getScopedPackages(parsedOptions.options, originalPackageInfos),
    };
    return { options: parsedOptions.options, parsedOptions, context };
  }

  afterEach(() => {
    if (repositoryFactory) {
      repositoryFactory.cleanUp();
      repositoryFactory = undefined;
    }
    tempDirs.forEach(dir => removeTempDir(dir));
    tempDirs.splice(0, tempDirs.length);
  });

  it('can perform a successful sync', async () => {
    repositoryFactory = new RepositoryFactory({
      folders: {
        packages: {
          foopkg: { version: '1.0.0' },
          barpkg: { version: '2.2.0' },
          bazpkg: { version: '3.0.0' },
        },
      },
    });
    repo = repositoryFactory.cloneRepository();

    // publish initial package versions from the repo
    mockNpm.publishPackage(repositoryFactory.fixture.folders.packages.foopkg);
    mockNpm.publishPackage(repositoryFactory.fixture.folders.packages.barpkg);

    // publish newer out-of-sync package versions
    mockNpm.publishPackage({ name: 'foopkg', version: '1.2.0' });
    mockNpm.publishPackage({ name: 'barpkg', version: '3.0.0' });

    // sync repo to published versions
    const { options, parsedOptions, context } = await getOptionsAndContext();
    await sync(options, context);

    const packageInfosAfterSync = getPackageInfos(parsedOptions);

    expect(packageInfosAfterSync['foopkg'].version).toEqual('1.2.0');
    expect(packageInfosAfterSync['barpkg'].version).toEqual('3.0.0');
    expect(packageInfosAfterSync['bazpkg'].version).toEqual('3.0.0');
  });

  it('can perform a successful sync using dist tag', async () => {
    repositoryFactory = new RepositoryFactory({
      folders: {
        packages: {
          apkg: { version: '1.0.0' },
          bpkg: { version: '2.2.0' },
          cpkg: { version: '3.0.0' },
        },
      },
    });
    repo = repositoryFactory.cloneRepository();

    // publish initial package versions from the repo
    mockNpm.publishPackage(repositoryFactory.fixture.folders.packages.apkg);
    mockNpm.publishPackage(repositoryFactory.fixture.folders.packages.bpkg);

    // publish newer out-of-sync package versions, one with a different tag
    mockNpm.publishPackage({ name: 'apkg', version: '2.0.0' }, 'beta');
    mockNpm.publishPackage({ name: 'bpkg', version: '3.0.0' });

    const { options, parsedOptions, context } = await getOptionsAndContext({
      tag: 'beta',
    });
    await sync(options, context);

    const packageInfosAfterSync = getPackageInfos(parsedOptions);

    // apkg should be updated to the new beta tag; others should not be updated
    expect(packageInfosAfterSync['apkg'].version).toEqual('2.0.0');
    expect(packageInfosAfterSync['bpkg'].version).toEqual('2.2.0');
    expect(packageInfosAfterSync['cpkg'].version).toEqual('3.0.0');
  });

  it('can perform a successful sync by forcing dist tag version', async () => {
    repositoryFactory = new RepositoryFactory({
      folders: {
        packages: {
          epkg: { version: '1.0.0' },
          fpkg: { version: '2.2.0' },
          gpkg: { version: '3.0.0' },
        },
      },
    });
    repo = repositoryFactory.cloneRepository();

    // publish initial package versions from the repo
    mockNpm.publishPackage(repositoryFactory.fixture.folders.packages.epkg);
    mockNpm.publishPackage(repositoryFactory.fixture.folders.packages.fpkg);

    // publish newer out-of-sync package versions, one with a different tag
    mockNpm.publishPackage({ name: 'epkg', version: '1.0.0-1' }, 'prerelease');
    mockNpm.publishPackage({ name: 'fpkg', version: '3.0.0' });

    const { options, parsedOptions, context } = await getOptionsAndContext({}, ['--tag', 'prerelease', '--force']);
    await sync(options, context);

    const packageInfosAfterSync = getPackageInfos(parsedOptions);

    expect(packageInfosAfterSync['epkg'].version).toEqual('1.0.0-1');
    expect(packageInfosAfterSync['fpkg'].version).toEqual('2.2.0');
    expect(packageInfosAfterSync['gpkg'].version).toEqual('3.0.0');
  });

  it('previews working-tree versions and remote tags as JSON without modifying files or refs', async () => {
    repositoryFactory = new RepositoryFactory({
      folders: {
        packages: {
          foo: { version: '1.0.0', beachball: { tag: 'alpha' } },
          bar: { version: '1.0.0', dependencies: { foo: '^1.0.0' } },
        },
      },
    });
    repo = repositoryFactory.cloneRepository();
    const head = repo.getCurrentHash();
    const writer = repositoryFactory.cloneRepository();
    writer.commitChange('README', 'new remote commit');
    writer.git(['tag', '-a', 'foo_v2.0.0', '-m', 'published']);
    writer.push();
    writer.git(['push', 'origin', '--tags']);
    const remoteHead = writer.getCurrentHash();

    repo.updateJsonFile('packages/foo/package.json', { version: '1.5.0' });
    mockNpm.publishPackage({ name: 'foo', version: '3.0.0' }, 'alpha');
    mockNpm.publishPackage({ name: 'foo', version: '2.0.0' }, 'beta');
    const { options, context } = await getOptionsAndContext({ gitTags: true, tag: 'alpha' }, [
      '--dry-run',
      '--json',
      '--check-tags',
      '--verbose',
      '--tag',
      'beta',
    ]);
    const packageInfosBefore = structuredClone(context.originalPackageInfos);
    const files = ['package.json', 'packages/foo/package.json', 'packages/bar/package.json', 'yarn.lock'];
    const before = files.map(file => fs.readFileSync(repo!.pathTo(file), 'utf8'));
    const refsBefore = repo.gitOutput(['show-ref']);
    const statusBefore = repo.status();
    const fetch = jest.spyOn(fetchModule, 'gitFetch');
    logs.clear();
    try {
      await sync(options, context);

      const report: unknown = JSON.parse(logs.getMockLines('log'));
      expect(report).toEqual({
        comparison: {
          head,
          remote: 'origin',
          branch: defaultRemoteBranchName.slice('origin/'.length),
          remoteHead,
        },
        changes: [{ name: 'foo', localVersion: '1.5.0', publishedVersion: '2.0.0', distTag: 'beta' }],
        missingVersions: [{ name: 'bar', localVersion: '1.0.0', distTag: 'beta' }],
        missingTags: [],
        warnings: [
          {
            code: 'head-out-of-sync',
            message:
              `HEAD (${head}) differs from ${defaultRemoteBranchName} (${remoteHead}). ` +
              'Comparing working-tree package versions.',
          },
        ],
      });
      expect(logs.mocks.log).toHaveBeenCalledTimes(1);
      expect(logs.getMockLines('error')).toBe(
        'Getting versions from registry for 2 package(s)...\nGetting refs from remote "origin"...'
      );

      expect(context.originalPackageInfos).toEqual(packageInfosBefore);
      expect(files.map(file => fs.readFileSync(repo!.pathTo(file), 'utf8'))).toEqual(before);
      expect(repo.gitOutput(['show-ref'])).toEqual(refsBefore);
      expect(repo.getCurrentHash()).toBe(head);
      expect(repo.status()).toEqual(statusBefore);
      expect(repo.getTags()).toEqual([]);
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      fetch.mockRestore();
    }
  });
});
