import fs from 'node:fs';
import path from 'node:path';
import * as Config from '../../config/config.ts';
import { DATA } from '../../lib/platform.ts';
import { hideInside, secretsInEnvironment, secretsNear, tokensIn } from '../../lib/secrets/index.ts';
import { Secrets } from '../approvals/index.ts';
import { WORK } from '../skills/index.ts';

const ownKeys = () =>
  ['window.key', 'team.key', 'mascot.token'].flatMap(name => {
    try {
      return fs.readFileSync(path.join(DATA, name), 'utf8').trim();
    } catch {
      return [];
    }
  });

function secretsOf(agentId: string, folders: string[]) {
  const { apiKey, deepgramKey, serverKey } = Config.get();
  return [
    ...Object.values(Secrets.load(agentId)),
    ...[apiKey, deepgramKey, serverKey].flatMap(key => key || []),
    ...ownKeys(),
    ...secretsInEnvironment(process.env),
    ...secretsNear([path.join(WORK, agentId), ...folders]),
  ];
}

export const cleanFor = <Value>(agentId: string, given: Value, folders: string[] = []): Value =>
  hideInside(given, secretsOf(agentId, folders));

export function tuckAway(agentId: string, text: string) {
  return tokensIn(text).reduce((told, token) => {
    const name = Secrets.keep(agentId, token);
    return told.replaceAll(token, `[a key Brok keeps private, use it as $${name} ${Secrets.HOW_TO_USE}]`);
  }, text);
}
