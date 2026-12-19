import { describe, expect, it } from '@jest/globals';
import { bumpMinSemverRange } from '../../bump/bumpMinSemverRange';

describe('bumpMinSemverRange', () => {
  it('preserves *', () => {
    const result = bumpMinSemverRange({ newVersion: '1.0.0', currentRange: '*' });
    expect(result).toBeUndefined();
  });

  it('preserves file: protocol with relative path', () => {
    const result = bumpMinSemverRange({ newVersion: '1.0.0', currentRange: 'file:../local-package' });
    expect(result).toBeUndefined();
  });

  it('preserves file: protocol with absolute path', () => {
    const result = bumpMinSemverRange({ newVersion: '1.0.0', currentRange: 'file:/absolute/path/to/package' });
    expect(result).toBeUndefined();
  });

  it('preserves catalog: protocol', () => {
    let result = bumpMinSemverRange({ newVersion: '1.0.0', currentRange: 'catalog:' });
    expect(result).toBe(true);
    result = bumpMinSemverRange({ newVersion: '1.0.0', currentRange: 'catalog:foo' });
    expect(result).toBe(true);
  });

  it.each(['~', '^'])('preserves %s and bumps to new version', prefix => {
    const result = bumpMinSemverRange({ newVersion: '1.3.0', currentRange: `${prefix}1.2.0` });
    expect(result).toBe(`${prefix}1.3.0`);
  });

  it('returns range from new version to next major with >=', () => {
    const result = bumpMinSemverRange({ newVersion: '1.3.0', currentRange: '>=1.2.0 <2.0.0' });
    expect(result).toBe('>=1.3.0 <2.0.0');
  });

  it('returns range from new version to next major with >', () => {
    const result = bumpMinSemverRange({ newVersion: '1.3.0', currentRange: '>1.2.0 <2.0.0' });
    expect(result).toBe('>=1.3.0 <2.0.0');
  });

  it('returns range from new version to next major with -', () => {
    const result = bumpMinSemverRange({ newVersion: '1.3.0', currentRange: '1.2.0 - 2.0.0' });
    expect(result).toBe('1.3.0 - 2.0.0');
  });

  it.each(['workspace:*', 'workspace:~', 'workspace:^'])('preserves %s', workspaceVersion => {
    const result = bumpMinSemverRange({ newVersion: '1.3.0', currentRange: workspaceVersion });
    expect(result).toBe(true);
  });

  it('bumps workspace:~x.y.z to workspace range with new version', () => {
    const result = bumpMinSemverRange({ newVersion: '1.2.1', currentRange: 'workspace:~1.2.0' });
    expect(result).toBe('workspace:~1.2.1');
  });

  it('bumps workspace:^x.y.z to workspace range with new version', () => {
    const result = bumpMinSemverRange({ newVersion: '1.3.0', currentRange: 'workspace:^1.2.0' });
    expect(result).toBe('workspace:^1.3.0');
  });

  it('preserves the workspace protocol when bumping an exact version', () => {
    const result = bumpMinSemverRange({ newVersion: '1.3.0', currentRange: 'workspace:1.2.0' });
    expect(result).toBe('workspace:1.3.0');
  });

  it('uses the new version for exact version match', () => {
    const result = bumpMinSemverRange({ newVersion: '1.3.0', currentRange: '1.2.0' });
    expect(result).toBe('1.3.0');
  });

  it('uses the new version if unknown non-semver format', () => {
    const result = bumpMinSemverRange({ newVersion: '1.3.0', currentRange: '#1.2.0' });
    expect(result).toBe('1.3.0');
  });

  it('preserves unrecognized range if new version satisfies it', () => {
    const result = bumpMinSemverRange({ newVersion: '1.3.0', currentRange: '1' });
    expect(result).toBeUndefined();
  });
});
