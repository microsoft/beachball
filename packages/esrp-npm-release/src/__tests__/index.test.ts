import { describe, expect, it } from '@jest/globals';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import packageJson from '../../package.json' with { type: 'json' };

describe('CLI', () => {
  it('prints the version without requiring release configuration', () => {
    const result = spawnSync(process.execPath, ['src/index.ts', '--version'], {
      cwd: path.resolve(import.meta.dirname, '../..'),
      env: {},
      encoding: 'utf8',
    });

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe(`${packageJson.version}\n`);
    expect(result.stderr).toBe('');
  });
});
