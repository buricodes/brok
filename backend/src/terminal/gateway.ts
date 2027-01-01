import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../lib/platform.ts';

const GATEWAY = process.env.BROK_GATEWAY || 'http://127.0.0.1:8800';
const KEY_FILE = process.env.BROK_KEY_FILE || path.join(Platform.DATA, 'team.key');
const ACCEPTED = 202;

export type FailureKind = 'noKey' | 'notRunning' | 'refused';
export class GatewayFailure extends Error {
  declare kind: FailureKind;
  declare status: number;
  constructor(kind: FailureKind, message = '', status = 0) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}

export interface TeamBot {
  name: string;
  main?: boolean;
  room?: boolean;
  busy?: boolean;
  paused?: boolean;
  purpose?: string;
}
export interface Reply {
  ok?: boolean;
  queued?: boolean;
  timedOut?: boolean;
  reply?: string;
  note?: string;
}
export interface Question {
  text: string;
  wait: boolean;
  timeoutSec: number;
  from?: string;
}
interface ChatMessage {
  from?: string;
  role: string;
  text: string;
}
export interface History {
  messages: ChatMessage[];
}

function teamKey() {
  if (process.env.BROK_KEY) return process.env.BROK_KEY;
  return fs.existsSync(KEY_FILE) ? fs.readFileSync(KEY_FILE, 'utf8').trim() : '';
}

async function request<Answer>(method: string, address: string, body?: object): Promise<Answer> {
  const key = teamKey();
  if (!key) throw new GatewayFailure('noKey');
  const response = await fetch(GATEWAY + address, {
    method,
    headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw new GatewayFailure('notRunning');
  });
  const answer = (await response.json().catch(() => ({}))) as Answer & { error?: string };
  if (!response.ok && response.status !== ACCEPTED)
    throw new GatewayFailure('refused', answer.error || `HTTP ${response.status}`, response.status);
  return answer;
}

const chatOf = (bot: string) => `/bots/${encodeURIComponent(bot)}/messages`;

export const listBots = () => request<{ bots: TeamBot[] }>('GET', '/bots');
export const ask = (bot: string, question: Question) => request<Reply>('POST', chatOf(bot), question);
export const stop = (bot: string) => request<object>('POST', `/bots/${encodeURIComponent(bot)}/interrupt`);
export function history(bot: string, limit: string, words?: string) {
  const query = new URLSearchParams({ limit, ...(words ? { q: words } : {}) });
  return request<History>('GET', `${chatOf(bot)}?${query}`);
}
export const historyText = ({ messages }: History) =>
  messages.map(message => `[${message.from || message.role}] ${message.text}`).join('\n\n');
