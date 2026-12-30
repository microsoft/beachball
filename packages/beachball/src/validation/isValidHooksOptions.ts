import type { HooksOptions } from '../types/BeachballOptions';

const packageHookNames = ['prebump', 'postbump', 'prepublish', 'postpublish'] as const;

export function isValidHooksOptions(hooks: HooksOptions): boolean {
  const conflicts: [string, string][] = packageHookNames
    .filter(hookName => hooks[hookName] && hooks.packages?.[hookName])
    .map(hookName => [`hooks.${hookName}`, `hooks.packages.${hookName}`]);

  // eslint-disable-next-line etc/no-deprecated -- detecting conflicting legacy configuration
  if (hooks.precommit && hooks.repo?.precommit) {
    conflicts.push(['hooks.precommit', 'hooks.repo.precommit']);
  }

  for (const [legacyName, nestedName] of conflicts) {
    console.error(`ERROR: Cannot define both "${legacyName}" and "${nestedName}".`);
  }

  return conflicts.length === 0;
}
