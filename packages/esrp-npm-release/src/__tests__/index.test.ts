import { describe, expect, it } from '@jest/globals';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

describe('CLI', () => {
  it('prints the version placeholder without requiring release configuration', () => {
    const result = spawnSync(process.execPath, ['src/index.ts', '--version'], {
      cwd: path.resolve(import.meta.dirname, '../..'),
      env: {},
      encoding: 'utf8',
    });

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe('ESRP_TOOL_VERSION_NUMBER\n');
    expect(result.stderr).toBe('');
  });
});
