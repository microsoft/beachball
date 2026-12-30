import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { initMockLogs } from '@microsoft/beachball-test-utilities';
import { RepositoryFactory } from '../../__fixtures__/repositoryFactory';
import { mockSpawnSuccess, MockSubprocessError } from '../../__fixtures__/mockSpawnResult';
import { getRemoteRefs } from '../../git/getRemoteRefs';
import * as gitAuthModule from '../../git/getGitAuthEnv';
import * as spawnModule from '../../spawn';

describe('getRemoteRefs', () => {
  const logs = initMockLogs({ mockBeforeEach: true });
  let factory: RepositoryFactory | undefined;

  afterEach(() => {
    jest.restoreAllMocks();
    factory?.cleanUp();
    factory = undefined;
  });

  it('reads live refs from a non-default remote without changing local refs', async () => {
    factory = new RepositoryFactory('single');
    const repo = factory.cloneRepository();
    repo.git(['remote', 'rename', 'origin', 'upstream']);
    repo.git(['tag', '-a', 'annotated', '-m', 'annotated']);
    repo.git(['tag', 'lightweight']);
    const annotatedHash = repo.git(['rev-parse', 'refs/tags/annotated']).stdout.trim();
    const head = repo.getCurrentHash();
    repo.git(['push', 'upstream', 'HEAD:refs/heads/release/v1', '--tags']);
    repo.git(['tag', '-d', 'annotated', 'lightweight']);
    repo.git(['tag', 'local-only']);
    const before = repo.gitOutput(['show-ref']);
    const spawn = jest.spyOn(spawnModule, 'spawn');

    expect(
      await getRemoteRefs(['refs/heads/release/v1', 'refs/tags/*'], {
        path: repo.rootPath,
        branch: 'upstream/release/v1',
      })
    ).toEqual({
      'refs/heads/release/v1': head,
      'refs/tags/annotated': annotatedHash,
      'refs/tags/lightweight': head,
    });
    expect(spawn).toHaveBeenCalledTimes(1);
    expect(repo.gitOutput(['show-ref'])).toEqual(before);
  });

  it('captures refs with verbose logging and passes read authentication', async () => {
    const head = 'a'.repeat(40);
    const spawn = jest
      .spyOn(spawnModule, 'spawn')
      .mockResolvedValue(mockSpawnSuccess({ output: `${head}\trefs/heads/main\n` }));
    const auth = jest.spyOn(gitAuthModule, 'getGitAuthEnv').mockReturnValue({ TEST_AUTH: 'fake' });
    const options = { path: '', branch: 'origin/main', gitToken: 'fake', gitTimeout: 100, verbose: true };

    expect(await getRemoteRefs(['refs/heads/main'], options)).toEqual({ 'refs/heads/main': head });
    expect(auth).toHaveBeenCalledWith({ ...options, remote: 'origin', env: process.env, operation: 'fetch' });
    expect(spawn).toHaveBeenCalledWith('git', ['ls-remote', '--refs', 'origin', 'refs/heads/main'], {
      cwd: '',
      timeout: 100,
      env: { TEST_AUTH: 'fake' },
    });
    expect(logs.getMockLines('log')).toBe('');
    expect(logs.getMockLines('error')).toBe('Getting refs from remote "origin"...');
  });

  it.each([
    { result: new MockSubprocessError({ output: 'remote unavailable' }), error: 'remote unavailable' },
    { result: mockSpawnSuccess({ output: 'not a ref' }), error: 'Unexpected git ls-remote output' },
  ])('rejects $error', async ({ result, error }) => {
    jest.spyOn(spawnModule, 'spawn').mockResolvedValue(result);
    await expect(getRemoteRefs(['refs/heads/main'], { path: '', branch: 'origin/main' })).rejects.toThrow(error);
  });
});
