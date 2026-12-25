import * as Apps from '../../apps/index.ts';
import * as WebRead from '../../webRead/index.ts';
import * as Changes from '../changes/index.ts';
import type { Reading, Watch } from '../types.ts';

type AppAsked = { app: string; tool: string; input: unknown; exact: boolean };

const REASON_LENGTH = 200;

function faultOf(watch: Watch, { message }: Error) {
  if (Apps.appState(watch.app!) === 'out')
    return new WebRead.Fault('signin', `${watch.appName} wants you to sign in again.`);
  const isOffline = /could not be reached|connection dropped/.test(message);
  return new WebRead.Fault(isOffline ? 'offline' : 'fail', message.slice(0, REASON_LENGTH));
}

export async function readApp(watch: Watch): Promise<Reading> {
  const asked = { ...watch, exact: true } as AppAsked;
  const answer = await Apps.look(watch.agentId, asked).catch(error => {
    throw faultOf(watch, error);
  });
  const items = Changes.itemsIn(answer.data) || Changes.itemsIn(answer.text);
  return { items, text: items ? items.map(({ text }) => text).join('\n') : WebRead.tidy(answer.text) };
}
