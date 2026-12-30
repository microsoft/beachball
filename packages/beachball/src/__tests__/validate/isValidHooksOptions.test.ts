import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { isValidHooksOptions } from '../../validation/isValidHooksOptions';

describe('isValidHooksOptions', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('allows legacy or nested hooks for different phases', () => {
    expect(
      isValidHooksOptions({
        prebump: () => {},
        packages: { postbump: () => {} },
        repo: { prepublish: () => {}, precommit: () => {} },
      })
    ).toBe(true);
  });

  it('rejects legacy and nested hooks for the same phase', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(
      isValidHooksOptions({
        prepublish: () => {},
        packages: { prepublish: () => {} },
        precommit: () => {},
        repo: { precommit: () => {} },
      })
    ).toBe(false);
    expect(consoleError.mock.calls).toEqual([
      ['ERROR: Cannot define both "hooks.prepublish" and "hooks.packages.prepublish".'],
      ['ERROR: Cannot define both "hooks.precommit" and "hooks.repo.precommit".'],
    ]);
  });
});
