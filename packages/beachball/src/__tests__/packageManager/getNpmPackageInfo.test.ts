import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { initMockLogs } from '@microsoft/beachball-test-utilities';
import { initNpmMock, mockNpmShowError } from '../../__fixtures__/mockNpm';
import { mockSpawnSuccess } from '../../__fixtures__/mockSpawnResult';
import { _packageContentTypeAccept, getNpmPackageInfo } from '../../packageManager/getNpmPackageInfo';

jest.mock('../../packageManager/npm');

describe('getNpmPackageInfo (mocked)', () => {
  const npmMock = initNpmMock();
  const logs = initMockLogs();
  const registry = 'https://registry.test/base';
  const options = { registry, path: '', timeout: 25 };

  it('fetches and validates an exact package manifest', async () => {
    // use a weird version to validate encoding (tags may not contain chars requiring encoding)
    const version = '1.0.0-alpha+001';
    npmMock.setRegistryData({ '@scope/pkg': { versions: ['1.0.0', version, '2.0.0'] } });

    const result = await getNpmPackageInfo('@scope/pkg', version, options);
    expect(result).toEqual({ name: '@scope/pkg', version: version });
    expect(npmMock.mockFetch).toHaveBeenCalledWith(
      new URL(registry + '/%40scope%2Fpkg/' + encodeURIComponent(version)),
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  });

  it('passes auth args', async () => {
    // Don't care about the result in this case
    await getNpmPackageInfo('foo', '1.0.0', { ...options, token: 'fake' });

    expect(npmMock.mockFetch).toHaveBeenCalledTimes(1);
    expect(npmMock.mockFetch).toHaveBeenCalledWith(new URL(registry + '/foo/1.0.0'), {
      headers: {
        Accept: _packageContentTypeAccept,
        Authorization: 'Bearer fake',
      },
      signal: expect.anything(),
    });
  });

  it('returns undefined without warning for a missing manifest', async () => {
    expect(await getNpmPackageInfo('foo', '1.0.0', { ...options, verbose: true })).toBeUndefined();
    expect(npmMock.mockFetch).toHaveBeenCalledTimes(1);
    expect(logs.mocks.warn).not.toHaveBeenCalled();
  });

  describe('retries', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });
    afterEach(() => {
      jest.useRealTimers();
    });

    it.each([408, 429, 500, 503])('retries transient HTTP status %s', async status => {
      npmMock.setRegistryData({ foo: { versions: ['1.0.0'] } });
      npmMock.mockFetch.mockResolvedValueOnce(new Response(undefined, { status }));

      const resultPromise = getNpmPackageInfo('foo', '1.0.0', options);
      await jest.runAllTimersAsync();

      expect(await resultPromise).toEqual({ name: 'foo', version: '1.0.0' });
      expect(npmMock.mockFetch).toHaveBeenCalledTimes(2);
    });

    it('retries a fetch failure', async () => {
      npmMock.setRegistryData({ foo: { versions: ['1.0.0'] } });
      npmMock.mockFetch.mockRejectedValueOnce(new TypeError('fetch failed'));

      const resultPromise = getNpmPackageInfo('foo', '1.0.0', options);
      await jest.runAllTimersAsync();

      expect(await resultPromise).toEqual({ name: 'foo', version: '1.0.0' });
      expect(npmMock.mockFetch).toHaveBeenCalledTimes(2);
    });

    it('stops after three retries', async () => {
      npmMock.mockFetch.mockResolvedValue(new Response(undefined, { status: 503 }));

      const resultPromise = getNpmPackageInfo('foo', '1.0.0', options);
      await jest.runAllTimersAsync();

      expect(await resultPromise).toBeUndefined();
      expect(npmMock.mockFetch).toHaveBeenCalledTimes(4);
    });
  });

  it.each([400, 409])('does not retry non-auth HTTP status %s', async status => {
    npmMock.mockFetch.mockResolvedValue(new Response(undefined, { status }));

    expect(await getNpmPackageInfo('foo', '1.0.0', options)).toBeUndefined();
    expect(npmMock.mockFetch).toHaveBeenCalledTimes(1);
  });

  it.each([401, 403])('falls back to npm CLI for auth HTTP status %s without an explicit token', async status => {
    npmMock.setRegistryData({ foo: { versions: ['1.0.0'] } });
    npmMock.mockFetch.mockResolvedValueOnce(new Response(undefined, { status }));

    expect(await getNpmPackageInfo('foo', '1.0.0', options)).toEqual({ name: 'foo', version: '1.0.0' });
    expect(npmMock.mockFetch).toHaveBeenCalledTimes(1);
    expect(npmMock.mock).toHaveBeenCalledWith(
      ['show', '--registry', registry, '--json', 'foo@1.0.0', 'name', 'version'],
      expect.objectContaining({ cwd: '' })
    );
  });

  it.each([401, 403])('throws without fallback for auth HTTP status %s with an explicit token', async status => {
    npmMock.mockFetch.mockResolvedValue(new Response(undefined, { status }));

    await expect(getNpmPackageInfo('foo', '1.0.0', { ...options, token: 'fake' })).rejects.toThrow(
      `Getting info about "foo@1.0.0" failed: ${status}`
    );
    expect(npmMock.mockFetch).toHaveBeenCalledTimes(1);
    expect(npmMock.mock).not.toHaveBeenCalled();
  });

  it('does not retry an invalid successful response', async () => {
    npmMock.mockFetch.mockResolvedValue(new Response(JSON.stringify({ name: 'foo' }), { status: 200 }));

    expect(await getNpmPackageInfo('foo', '1.0.0', options)).toBeUndefined();
    expect(npmMock.mockFetch).toHaveBeenCalledTimes(1);
  });

  describe('strict lookups', () => {
    beforeEach(() => {
      npmMock.mockFetch.mockReset().mockImplementation(() => Promise.resolve(new Response(undefined, { status: 404 })));
    });

    it.each([registry, undefined])(
      'keeps missing versions distinct from failures with registry=%s',
      async selectedRegistry => {
        expect(
          await getNpmPackageInfo('foo', 'latest', { ...options, registry: selectedRegistry }, true)
        ).toBeUndefined();
      }
    );

    it.each([registry, undefined])('propagates HTTP errors with registry=%p', async selectedRegistry => {
      npmMock.mockFetch.mockResolvedValueOnce(new Response(undefined, { status: 400 }));
      npmMock.setCommandOverride('show', () =>
        Promise.resolve(mockNpmShowError('foo', 'latest', { code: 'E400', summary: 'Bad request' }))
      );
      await expect(
        getNpmPackageInfo('foo', 'latest', { ...options, registry: selectedRegistry }, true)
      ).rejects.toThrow('400');
    });

    it.each([null, {}, { name: 'other', version: '1.0.0' }])('rejects invalid package info %p', async data => {
      npmMock.mockFetch.mockResolvedValueOnce(new Response(JSON.stringify(data)));
      await expect(getNpmPackageInfo('foo', 'latest', options, true)).rejects.toThrow('invalid package info');
    });

    it('rejects malformed npm CLI responses', async () => {
      npmMock.setCommandOverride('show', () => Promise.resolve(mockSpawnSuccess({ output: 'not JSON' })));
      await expect(getNpmPackageInfo('foo', 'latest', { ...options, registry: undefined }, true)).rejects.toThrow(
        'invalid JSON'
      );
    });

    it.each(['network', 'http'] as const)('propagates an exhausted %s failure after retries', async failure => {
      jest.useFakeTimers();
      try {
        if (failure === 'network') {
          npmMock.mockFetch.mockRejectedValue(new TypeError('fetch failed'));
        } else {
          npmMock.mockFetch.mockImplementation(() => Promise.resolve(new Response(undefined, { status: 503 })));
        }
        const assertion = expect(getNpmPackageInfo('foo', 'latest', options, true)).rejects.toThrow(
          failure === 'network' ? 'fetch failed' : '503'
        );
        await jest.runAllTimersAsync();
        await assertion;
        expect(npmMock.mockFetch).toHaveBeenCalledTimes(4);
      } finally {
        jest.useRealTimers();
      }
    });
  });
});
