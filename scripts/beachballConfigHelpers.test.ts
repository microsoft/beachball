import { beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import fs from 'node:fs';
import path from 'node:path';
import { getActionTags, getGitTag, normalPackages, postbumpHook, prepublishHook } from './beachballConfigHelpers.ts';

describe('getActionTags', () => {
  it('strips the action prefix and builds exact + major tags', () => {
    expect(getActionTags('@microsoft/beachball-action-should-release', '1.2.3')).toEqual({
      actionName: 'should-release',
      exactTag: 'should-release_v1.2.3',
      majorTag: 'should-release_v1',
    });
  });

  it('uses the major component of the version for majorTag', () => {
    expect(getActionTags('@microsoft/beachball-action-publish', '10.0.0-beta.1')).toEqual({
      actionName: 'publish',
      exactTag: 'publish_v10.0.0-beta.1',
      majorTag: 'publish_v10',
    });
  });
});

describe('getGitTag', () => {
  it.each(normalPackages)('returns the default tag for %s', name => {
    const defaultTag = name + '_v3.0.0';
    expect(getGitTag({ name, version: '3.0.0' }, defaultTag)).toBe(defaultTag);
  });

  it('returns [exactTag, majorTag] for action packages', () => {
    expect(getGitTag({ name: '@microsoft/beachball-action-should-release', version: '1.2.3' }, 'default')).toEqual([
      'should-release_v1.2.3',
      'should-release_v1',
    ]);
  });

  it('returns [exactTag, majorTag] for renovate package', () => {
    expect(getGitTag({ name: '@microsoft/m365-renovate-config', version: '1.2.3' }, 'default')).toEqual([
      'renovate_v1.2.3',
      'renovate_v1',
    ]);
  });

  it('returns tag for skill package', () => {
    expect(getGitTag({ name: '@microsoft/beachball-skills', version: '1.0.4' }, 'default')).toBe(
      'beachball-skills_v1.0.4'
    );
  });

  // ensure new packages get proper tags
  it('throws on unrecognized package', () => {
    expect(() => getGitTag({ name: 'foo', version: '3.0.0' }, 'foo_v3.0.0')).toThrow(
      'Unhandled package "foo" in custom getGitTag'
    );
  });
});

describe('prepublishHook', () => {
  let readFileSync: jest.SpiedFunction<typeof fs.readFileSync>;
  let writeFileSync: jest.SpiedFunction<typeof fs.writeFileSync>;

  beforeAll(() => {
    readFileSync = jest.spyOn(fs, 'readFileSync');
    writeFileSync = jest.spyOn(fs, 'writeFileSync');
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  beforeEach(() => {
    readFileSync.mockReturnValue('logger.log("ESRP_TOOL_VERSION_NUMBER");');
    writeFileSync.mockImplementation(() => undefined);
  });

  it('does nothing for other packages', () => {
    prepublishHook('/some/path', 'beachball', '3.0.0');

    expect(readFileSync).not.toHaveBeenCalled();
    expect(writeFileSync).not.toHaveBeenCalled();
  });

  it('stamps the bundle with the post-bump version', () => {
    const packagePath = path.resolve('/repo/packages/esrp-npm-release');
    prepublishHook(packagePath, '@microsoft/esrp-npm-release', '0.2.0-beta.1');

    expect(readFileSync).toHaveBeenCalledWith(path.join(packagePath, 'src/index.ts'), 'utf8');
    expect(readFileSync).toHaveBeenCalledWith(path.join(packagePath, 'dist/index.mjs'), 'utf8');
    expect(writeFileSync).toHaveBeenCalledWith(path.join(packagePath, 'dist/index.mjs'), 'logger.log("0.2.0-beta.1");');
  });

  it('allows retrying with the same version without rewriting the bundle', () => {
    const packagePath = path.resolve('/repo/packages/esrp-npm-release');
    let content = 'logger.log("ESRP_TOOL_VERSION_NUMBER");';
    readFileSync.mockImplementation(file =>
      file === path.join(packagePath, 'src/index.ts') ? 'logger.log("ESRP_TOOL_VERSION_NUMBER");' : content
    );
    writeFileSync.mockImplementation((_file, data) => {
      content = String(data);
    });

    prepublishHook(packagePath, '@microsoft/esrp-npm-release', '0.2.0-beta.1');
    prepublishHook(packagePath, '@microsoft/esrp-npm-release', '0.2.0-beta.1');

    expect(content).toBe('logger.log("0.2.0-beta.1");');
    expect(writeFileSync).toHaveBeenCalledTimes(1);
  });

  it('fails without modifying the bundle if the placeholder is missing from the source', () => {
    readFileSync.mockReturnValueOnce('logger.log("0.1.7");');
    const packagePath = path.resolve('/repo/packages/esrp-npm-release');

    expect(() => prepublishHook(packagePath, '@microsoft/esrp-npm-release', '0.2.0')).toThrow(
      `Could not find ESRP_TOOL_VERSION_NUMBER in ${path.join(packagePath, 'src/index.ts')}`
    );
    expect(readFileSync.mock.calls).toEqual([[path.join(packagePath, 'src/index.ts'), 'utf8']]);
    expect(writeFileSync).not.toHaveBeenCalled();
  });
});

describe('postbumpHook', () => {
  let globSync: jest.SpiedFunction<typeof fs.globSync>;
  let readFileSync: jest.SpiedFunction<typeof fs.readFileSync>;
  let writeFileSync: jest.SpiedFunction<typeof fs.writeFileSync>;
  let consoleLog: jest.SpiedFunction<typeof console.log>;

  beforeAll(() => {
    // Spying directly on fs methods seems to work since the tested file is CJS?
    globSync = jest.spyOn(fs, 'globSync');
    readFileSync = jest.spyOn(fs, 'readFileSync');
    writeFileSync = jest.spyOn(fs, 'writeFileSync');
    consoleLog = jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  beforeEach(() => {
    globSync.mockReturnValue(['beachball-change-file/SKILL.md']);
    readFileSync.mockImplementation(() => '');
    writeFileSync.mockImplementation(() => undefined);
  });

  it('does nothing for non-action, non-skill packages', () => {
    postbumpHook('/some/path', 'beachball', '3.0.0');

    expect(readFileSync).not.toHaveBeenCalled();
    expect(writeFileSync).not.toHaveBeenCalled();
    expect(consoleLog).not.toHaveBeenCalled();
  });

  it('replaces existing major-version references with the new majorTag', () => {
    readFileSync.mockReturnValueOnce(
      [
        '# should-release action',
        'Use `uses: microsoft/beachball/actions/should-release@should-release_v1` in your workflow.',
        'Older: microsoft/beachball/actions/should-release@should-release_v0.',
      ].join('\n')
    );

    const packagePath = path.resolve('/repo/actions/should-release');
    postbumpHook(packagePath, '@microsoft/beachball-action-should-release', '2.0.0');

    expect(readFileSync).toHaveBeenCalledWith(path.join(packagePath, 'README.md'), 'utf8');
    expect(writeFileSync).toHaveBeenCalledWith(
      path.join(packagePath, 'README.md'),
      [
        '# should-release action',
        'Use `uses: microsoft/beachball/actions/should-release@should-release_v2` in your workflow.',
        'Older: microsoft/beachball/actions/should-release@should-release_v2.',
      ].join('\n')
    );

    expect(consoleLog).toHaveBeenCalledWith(
      'Updating README.md for @microsoft/beachball-action-should-release to use new tag should-release_v2'
    );
  });

  it('writes the file unchanged when no matching tags are present', () => {
    readFileSync.mockReturnValueOnce('readme with no tag references');

    const packagePath = path.resolve('/repo/packages/publish');
    postbumpHook(packagePath, '@microsoft/beachball-action-publish', '5.1.0');

    expect(writeFileSync).toHaveBeenCalledWith(path.join(packagePath, 'README.md'), 'readme with no tag references');
  });

  it('does not rewrite tags belonging to a different action', () => {
    readFileSync.mockReturnValueOnce('See also publish_v1 for the publish action.');

    const packagePath = path.resolve('/repo/packages/should-release');
    postbumpHook(packagePath, '@microsoft/beachball-action-should-release', '2.0.0');

    expect(writeFileSync).toHaveBeenCalledWith(
      path.join(packagePath, 'README.md'),
      'See also publish_v1 for the publish action.'
    );
  });

  it('replaces existing yarn plugin tag references with the new version', () => {
    readFileSync.mockReturnValueOnce(
      '# yarn-plugin-npmrc\n' +
        'yarn plugin import https://raw.githubusercontent.com/microsoft/beachball/yarn-plugin-npmrc_v0.4.1/yarn-plugins/npmrc/dist/plugin.js'
    );

    const packagePath = path.resolve('/repo/yarn-plugins/npmrc');
    postbumpHook(packagePath, '@microsoft/beachball-yarn-plugin-npmrc', '0.4.2');

    expect(readFileSync).toHaveBeenCalledWith(path.join(packagePath, 'README.md'), 'utf8');
    expect(writeFileSync).toHaveBeenCalledWith(
      path.join(packagePath, 'README.md'),
      '# yarn-plugin-npmrc\n' +
        'yarn plugin import https://raw.githubusercontent.com/microsoft/beachball/yarn-plugin-npmrc_v0.4.2/yarn-plugins/npmrc/dist/plugin.js',
      'utf8'
    );

    expect(consoleLog).toHaveBeenCalledWith(
      'Updating README.md for @microsoft/beachball-yarn-plugin-npmrc to use new tag yarn-plugin-npmrc_v0.4.2'
    );
  });

  it('replaces the shared version in every discovered skill without changing body content', () => {
    globSync.mockReturnValue(['beachball-change-file/SKILL.md', 'future-skill/SKILL.md']);
    const skillMdContent = `---
name: beachball-change-file
description: How to create a Beachball change file. ONLY use this skill when the user asks to generate change files, before pushing a branch, or before creating a PR.
license: MIT
metadata:
  version: 1.0.3
  source: https://github.com/microsoft/beachball/blob/main/skills/beachball-change-file/SKILL.md
---

some skill content
  version: 1.0.3`;
    const futureSkillContent = skillMdContent.replaceAll('beachball-change-file', 'future-skill');
    readFileSync.mockReturnValueOnce(skillMdContent).mockReturnValueOnce(futureSkillContent);

    const skillsPath = path.resolve('/repo/skills');
    postbumpHook(skillsPath, '@microsoft/beachball-skills', '1.0.4');
    expect(writeFileSync.mock.calls).toEqual([
      [
        path.join(skillsPath, 'beachball-change-file/SKILL.md'),
        skillMdContent.replace('version: 1.0.3', 'version: 1.0.4'),
      ],
      [path.join(skillsPath, 'future-skill/SKILL.md'), futureSkillContent.replace('version: 1.0.3', 'version: 1.0.4')],
    ]);
  });

  it.each([
    ['frontmatter', 'in', 'skill without frontmatter'],
    ['version field in frontmatter', 'of', '---\nname: future-skill\n---\n'],
  ])('fails if a discovered skill is missing %s', (field, preposition, skillContent) => {
    globSync.mockReturnValue(['beachball-change-file/SKILL.md', 'future-skill/SKILL.md']);
    readFileSync.mockReturnValueOnce('---\nmetadata:\n  version: 1.0.3\n---\n').mockReturnValueOnce(skillContent);

    const skillsPath = path.resolve('/repo/skills');
    expect(() => postbumpHook(skillsPath, '@microsoft/beachball-skills', '1.0.4')).toThrow(
      `Could not find ${field} ${preposition} ${path.join(skillsPath, 'future-skill/SKILL.md')}`
    );
  });
});
