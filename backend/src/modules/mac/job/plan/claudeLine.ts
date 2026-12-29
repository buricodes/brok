import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import * as Config from '../../../../config/config.ts';
import * as Platform from '../../../../lib/platform.ts';
import { Accounts } from '../../../accounts/index.ts';
import type { ApiUsage } from '../../../models/types.ts';
import type { Block } from '../types.ts';
import { PLAN_SYSTEM } from './instructions.ts';

interface LineNews {
  type: string;
  event?: { type: string; delta?: { type?: string; text?: string } };
  is_error?: boolean;
  result?: string;
  usage?: ApiUsage;
}
export interface Reply {
  text: string;
  usage: ApiUsage;
}
interface Waiting {
  onText: (part: string) => void;
  resolve: (reply: Reply) => void;
  reject: (error: Error) => void;
}

const FOLDER = path.join(Platform.DATA, 'hands');
const ANSWER_MS = Number(process.env.BROK_PLAN_ANSWER_MS) || 60_000;
const NOT_FOR_THE_PLAN = /^(ANTHROPIC_|CLAUDECODE$|CLAUDE_CODE_|CLAUDE_CONFIG_DIR$)/;
export const LINE_CLOSED = 'Claude Code terminated before its answer was finished.';

const argumentsFor = (model: string) => [
  '-p',
  ...['--input-format', 'stream-json'],
  ...['--output-format', 'stream-json'],
  '--include-partial-messages',
  '--verbose',
  '--no-session-persistence',
  ...['--setting-sources', 'project,local'],
  ...['--system-prompt', PLAN_SYSTEM],
  ...['--tools', ''],
  '--strict-mcp-config',
  ...['--model', model],
  ...['--effort', 'low'],
];

function environmentFor(account: string) {
  const usual = Object.entries(process.env).filter(([name]) => !NOT_FOR_THE_PLAN.test(name));
  return { ...Object.fromEntries(usual), ...Accounts.envFor('', account) };
}

function readNews(line: string): LineNews | null {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

export class ClaudeLine {
  readonly model: string;
  readonly account = Accounts.planAccount();
  readonly #child: ChildProcess;
  #waiting: Waiting | null = null;
  isClosed = false;
  messagesTold = 0;
  tokens = 0;

  constructor(model: string) {
    this.model = model;
    fs.mkdirSync(FOLDER, { recursive: true });
    this.#child = spawn(Config.claudeBin()!, argumentsFor(model), {
      cwd: FOLDER,
      env: environmentFor(this.account),
      stdio: ['pipe', 'pipe', 'ignore'],
    });
    this.#child.on('error', () => this.close());
    this.#child.on('close', () => this.close());
    this.#child.stdin!.on('error', () => this.close());
    readline.createInterface({ input: this.#child.stdout! }).on('line', line => this.#hear(readNews(line)));
  }

  async ask(content: Block[], signal: AbortSignal, onText: (part: string) => void): Promise<Reply> {
    signal.throwIfAborted();
    if (this.isClosed) throw new Error(LINE_CLOSED);
    const close = () => this.close();
    const timer = setTimeout(close, ANSWER_MS);
    signal.addEventListener('abort', close);
    try {
      return await new Promise<Reply>((resolve, reject) => {
        this.#waiting = { onText, resolve, reject };
        const message = { type: 'user', message: { role: 'user', content } };
        this.#child.stdin!.write(`${JSON.stringify(message)}\n`);
      });
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', close);
      this.#waiting = null;
    }
  }

  close() {
    if (this.isClosed) return;
    this.isClosed = true;
    this.#child.kill('SIGKILL');
    this.#waiting?.reject(new Error(LINE_CLOSED));
  }

  #hear(news: LineNews | null) {
    if (!news || !this.#waiting) return;
    const { type, delta } = news.event || {};
    if (type === 'content_block_delta' && delta?.type === 'text_delta')
      this.#waiting.onText(delta.text || '');
    if (news.type === 'result') this.#finish(news, this.#waiting);
  }

  #finish({ is_error: hasFailed, result: text = '', usage = {} }: LineNews, { resolve, reject }: Waiting) {
    const limit = Accounts.noteResult(text, !hasFailed, this.account);
    if (hasFailed || limit) reject(new Error(text || 'Claude Code could not answer.'));
    else resolve({ text, usage });
  }
}
