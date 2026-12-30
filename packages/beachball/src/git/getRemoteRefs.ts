import { spawn } from '../spawn';
import { BeachballError } from '../types/BeachballError';
import type { BeachballOptions } from '../types/BeachballOptions';
import { getGitAuthEnv } from './getGitAuthEnv';
import { getRemoteBranch } from './getRemoteBranch';

/** Read matching refs from the configured remote without fetching or changing local refs. */
export async function getRemoteRefs(
  patterns: string[],
  options: Pick<BeachballOptions, 'branch' | 'path' | 'gitToken' | 'gitTimeout' | 'verbose'>
): Promise<Record<string, string>> {
  const { remote } = getRemoteBranch(options);
  options.verbose && console.error(`Getting refs from remote "${remote}"...`);
  const result = await spawn('git', ['ls-remote', '--refs', remote, ...patterns], {
    cwd: options.path,
    timeout: options.gitTimeout,
    env: getGitAuthEnv({ ...options, remote, env: process.env, operation: 'fetch' }),
  });
  if (!result.success) {
    throw new BeachballError(`Could not list refs on "${remote}": ${result.output || result.message}`, {
      cause: result,
    });
  }

  const refs: Record<string, string> = {};
  for (const line of result.stdout.split('\n').filter(Boolean)) {
    const match = /^([a-f0-9]{40}|[a-f0-9]{64})\t(refs\/.+)$/.exec(line);
    if (!match) {
      throw new BeachballError(`Unexpected git ls-remote output from "${remote}": ${line}`);
    }
    refs[match[2]] = match[1];
  }
  return refs;
}
