import type { BeachballConfig } from './packages/beachball/src/index.ts';

// NOTE: Release-specific settings are in beachball.release.mts
// (this isn't strictly necessary for all settings, but some cause conflicts)

export default {
  branch: 'main',
  commit: false,
  ignorePatterns: ['.*', 'eslint.config.*', 'jest.config.*', '**/__*/**'],

  // TODO (release): re-enable -- it has to be disabled while releasing actions separately
  groupChanges: false,
  // TODO (release): change back to major
  disallowedChangeTypes: ['prerelease'],
} satisfies BeachballConfig;
