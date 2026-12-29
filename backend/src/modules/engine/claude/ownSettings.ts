import * as Privacy from '../../privacy/index.ts';

const SAFE_GIT = { 'safe.bareRepository': 'explicit', 'core.fsmonitor': 'false' };

export function safeGit(environment: NodeJS.ProcessEnv = process.env) {
  const already = Number(environment.GIT_CONFIG_COUNT) || 0;
  const rules = Object.entries(SAFE_GIT);
  return Object.fromEntries([
    ['GIT_CONFIG_COUNT', String(already + rules.length)],
    ...rules.flatMap(([name, value], place) => [
      [`GIT_CONFIG_KEY_${already + place}`, name],
      [`GIT_CONFIG_VALUE_${already + place}`, value],
    ]),
  ]) as Record<string, string>;
}

export const guardedEnvironment = () => ({
  ...safeGit(),
  CLAUDE_CODE_SHELL_PREFIX: Privacy.shellThatHides(),
});
