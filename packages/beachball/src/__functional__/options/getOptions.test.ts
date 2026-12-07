import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { initMockLogs } from '@microsoft/beachball-test-utilities';
import { RepositoryFactory } from '../../__fixtures__/repositoryFactory';
import { getDefaultOptions } from '../../options/getDefaultOptions';
import { getOptions } from '../../options/getOptions';
import type { RepoOptions } from '../../types/BeachballOptions';

describe('getOptions', () => {
  initMockLogs({ alsoLog: ['error', 'warn'] });

  let repositoryFactory: RepositoryFactory;
  // Don't reuse a repo in these tests! If multiple tests load beachball.config.js from the same path,
  // it will use the version from the require cache, which will have outdated contents.

  // Return a new object each time since getRepoOptions caches the result based on object identity.
  const baseArgv = () => ['node', 'beachball', 'check'];

  beforeAll(() => {
    repositoryFactory = new RepositoryFactory('single');
  });

  afterAll(() => {
    repositoryFactory.cleanUp();
  });

  it('--config overrides configuration path', async () => {
    const repo = repositoryFactory.cloneRepository();
    repo.writeFile('beachball.config.js', 'module.exports = { branch: "origin/main" };');
    repo.writeFile('alternate.config.js', 'module.exports = { branch: "origin/foo" };');

    const parsedOptions = await getOptions({
      argv: [...baseArgv(), '--config', 'alternate.config.js'],
      env: {},
      cwd: repo.rootPath,
    });
    expect(parsedOptions.options.branch).toEqual('origin/foo');
  });

  it('overrides repo options with CLI options', async () => {
    const repo = repositoryFactory.cloneRepository();
    const repoOptions: Partial<RepoOptions> = { branch: 'origin/foo', bump: false };
    repo.writeFile('beachball.config.js', `module.exports = ${JSON.stringify(repoOptions)};`);

    const parsedOptions = await getOptions({
      argv: [...baseArgv(), '--branch', 'origin/bar', '--bump'],
      cwd: repo.rootPath,
      env: {},
    });
    expect(parsedOptions).toEqual({
      options: {
        ...getDefaultOptions(),
        ...repoOptions,
        branch: 'origin/bar',
        bump: true,
        command: 'check',
        path: repo.rootPath,
      },
      repoOptions,
      configPath: repo.pathTo('beachball.config.js'),
      cliOptions: { path: repo.rootPath, command: 'check', branch: 'origin/bar', bump: true },
    });
  });

  it('for canary command, uses canaryName as tag instead of repo tag', async () => {
    const repo = repositoryFactory.cloneRepository();
    repo.writeFile('beachball.config.js', 'module.exports = { tag: "latest" };');

    const parsedOptions = await getOptions({
      argv: ['node', 'beachball', 'canary', '--canary-name', 'foo'],
      cwd: repo.rootPath,
      env: {},
    });
    expect(parsedOptions.options.tag).toEqual('foo');
  });

  it('for canary command, prefers CLI tag over repo tag', async () => {
    const repo = repositoryFactory.cloneRepository();
    repo.writeFile('beachball.config.js', 'module.exports = { tag: "latest" };');

    const parsedOptions = await getOptions({
      argv: ['node', 'beachball', 'canary', '--canary-name', 'foo', '--tag', 'bar'],
      cwd: repo.rootPath,
      env: {},
    });
    expect(parsedOptions.options.tag).toEqual('bar');
  });
});
