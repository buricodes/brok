import { reachesPrivateData } from './secretCommands.ts';
import { encodesKeyFile, looksSecret, pointsAtSecret } from './secretPaths.ts';
import type { ToolInput } from './types.ts';

const PATH_FIELDS = ['file_path', 'path', 'notebook_path'];
const PATH = /^(\/|~|\.\.?\/|file:\/\/)[^\n]*$/i;
const SECRETS_IN_INPUT = [
  /\b(brok-db\.json|keys\.json|team\.key|mascot\.token|window\.key|keychain\.pass|logins\.enc|apps\.enc|signins\.enc|google\.enc)\b/i,
  /(Application[\\\s'"]*Support[\\'"]*\/Brok|\.local\/share\/brok|BROK_DATA)[\\'"}]*\/config\.json|\.\.\/\.\.\/config\.json/i,
  /(Application[\\\s'"]*Support[\\'"]*\/Brok|\.local\/share\/brok|BROK_DATA)[\\'"\/}]*(\s|&&|;)[\s\S]*(^|[\s'"=])config\.json/i,
  /(Application[\\\s'"]*Support[\\'"]*\/Brok|\.local\/share\/brok|BROK_DATA|\.\.\/\.\.)[\\'"}]*\/(meetings|day|claude-local|watch|pages|lighter|Partitions|runs)\b/i,
  /\bsecurity\s+(-\w+\s+)*(find-(generic|internet|certificate)-password|dump-keychain|export|unlock-keychain)\b|\bsecret-tool\s+(lookup|search)\b/i,
  /\bprintenv\b|(^|[\s;&|"])env\s*($|[|;&>"])|\bexport\s+-p\b|\bset\s*\|\s*grep|\/proc\/[^"\s]*\/environ|\$\{?(ANTHROPIC_API_KEY|CLAUDE_CODE_OAUTH_TOKEN|OPENAI_API_KEY)\b/i,
  /(localhost\.?|[\w-]+\.internal\.?|\d+(\.\d+){1,3}|\d{8,}|0x[\da-f]+|\[[\da-f:.]+\])(:|\/|\s+)(8799|8800|8798)\b/i,
];

export function touchesSecret(agentId: string, tool: string, input?: ToolInput | null) {
  if (PATH_FIELDS.some(field => pointsAtSecret(agentId, input?.[field]))) return true;
  if (tool === 'Bash' && reachesPrivateData(agentId, input?.command)) return true;
  if (tool === 'Bash' && encodesKeyFile(String(input?.command || ''))) return true;
  const written = JSON.stringify(input || {});
  return looksSecret(written) || SECRETS_IN_INPUT.some(pattern => pattern.test(written));
}

export const givesSecretPath = (agentId: string, input: ToolInput = {}) =>
  Object.values(input).some(
    given => typeof given === 'string' && PATH.test(given) && pointsAtSecret(agentId, given),
  );
