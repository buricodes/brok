import { isFinal, MESSAGE_BOX } from './finalWords.ts';
import { askIfRisky } from './askIfRisky.ts';
import { runsEverything } from './modes.ts';
import { askFirst } from './requests/index.ts';
import { agreeTo, hasAgreed, hostOf, isLocal } from './sites.ts';

type Kind = 'send' | 'buy' | 'delete';

const NOT_LASTING =
  /^(accept|agree|apply|allow|reset|share|install|sign out|log out|grant|order by|remove (all )?filters?|clear)\b/i;
const BUYS =
  /\b(buy|pay|payment|purchase|checkout|check out|order|subscribe|donate|transfer|withdraw|book|reserve)\b|kaufen|bezahlen|bestellen|überweisen|buchen|acheter|payer|commander|réserver|comprar|pagar|reservar|acquista|compra|paga|ordina|prenota|kopen|betalen|购买|購買|支付|付款|購入/i;
const DELETES =
  /\b(delete|remove|erase|trash|bin|empty|discard|cancel|deactivate|revoke|uninstall|unsubscribe)\b|löschen|entfernen|kündigen|supprimer|effacer|eliminar|borrar|excluir|apagar|elimina|cancella|verwijderen|删除|刪除|削除/i;
const IN_WORDS: Record<Kind, string> = {
  send: 'press Send, Post and similar buttons',
  buy: 'press Buy, Pay and similar buttons',
  delete: 'press Delete and similar buttons',
};
const LONGEST_NAME = 80;
const CONCERN =
  'the Bot is about to press this button on a website. Allow it when the user asked for what it does, or when it changes nothing for anyone else.';

const kindOf = (label: string): Kind => (DELETES.test(label) ? 'delete' : BUYS.test(label) ? 'buy' : 'send');

export const isLastStep = (label: string, role: string, typed: boolean) =>
  !NOT_LASTING.test(label.trim()) && isFinal(label, { role, typed });
export const isMessageBox = (label: string) => MESSAGE_BOX.test(label) && !/search/i.test(label);
export const pressesFreely = (address: string) => isLocal(address);

export async function mayPress(agentId: string, address: string, label: string) {
  const host = hostOf(address) || 'this page';
  const kind = kindOf(label);
  const name = label.trim().slice(0, LONGEST_NAME);
  if (kind !== 'buy' && (runsEverything(agentId) || hasAgreed(agentId, `${kind} ${host}`))) return true;
  const request = {
    command: `Press “${name}” on ${host}`,
    summary: `Press “${name}” on ${host}`,
    reason: `This is the last step on ${host}: pressing “${name}”.`,
    key: `press:${kind}:${host}`,
    what: `${IN_WORDS[kind]} on ${host}`,
  };
  if (kind === 'buy') return askFirst(agentId, request);
  const input = { button: name, page: address };
  const isAllowed = await askIfRisky(
    { agentId, tool: 'mcp__browser__browser_click', input, concern: CONCERN },
    request,
  );
  if (isAllowed) agreeTo(agentId, `${kind} ${host}`);
  return isAllowed;
}
