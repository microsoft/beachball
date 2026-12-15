import { describe, expect, it } from '@jest/globals';
import { tgzUtils } from '@yarnpkg/core';
import { npath, ppath, xfs } from '@yarnpkg/fslib';
import { createSync } from 'tar';

describe('Yarn core tar compatibility patch', () => {
  it.each([false, true])('extracts archives with gzip=%s', async gzip => {
    await xfs.mktempPromise(async cwd => {
      const source = ppath.join(cwd, 'source');
      const target = ppath.join(cwd, 'target');
      await xfs.mkdirpPromise(ppath.join(source, 'package', 'lib'));
      await xfs.mkdirpPromise(target);
      await xfs.writeFilePromise(ppath.join(source, 'skipped.txt'), 'Skip this entry and its body');
      await xfs.writeFilePromise(ppath.join(source, 'package', 'index.js'), 'module.exports = 42;');
      await xfs.writeFilePromise(ppath.join(source, 'package', 'lib', 'nested.js'), 'module.exports = 43;');

      const archive = Buffer.concat([
        ...createSync({ cwd: npath.fromPortablePath(source), gzip }, ['skipped.txt', 'package']),
      ]);
      await tgzUtils.extractArchiveTo(archive, xfs, { prefixPath: target, stripComponents: 1 });

      expect(await xfs.readdirPromise(target)).toEqual(['index.js', 'lib']);
      expect(await xfs.readFilePromise(ppath.join(target, 'index.js'), 'utf8')).toBe('module.exports = 42;');
      expect(await xfs.readFilePromise(ppath.join(target, 'lib', 'nested.js'), 'utf8')).toBe('module.exports = 43;');
    });
  });
});
