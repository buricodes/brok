import { now, rid } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import * as Computers from '../computers/index.ts';
import { endAsk, endAsksOf, isOpen, patchAsk, showAsk, type OpenAsk } from './openAsks.ts';
import { readPassword, savePicture } from './repository.ts';
import {
  change,
  forgetRefusals,
  loginsFor,
  mayTypeUnasked,
  nameOfSite,
  noteRefusal,
  remove,
} from './savedLogins.ts';
import { look, picture } from './signInPage.ts';
import { siteOf } from './sites.ts';
import { type } from './typeLogin.ts';
import { borrow, typing } from './typingNow.ts';
import type { LoginAsk, LoginChoice, SavedLogin, SignInPage, TypingResult } from './types.ts';

const LONGEST_REASON = 240;

let findComputer = async (botId: string) => (await Computers.ensure(botId))?.cdp;
export const setComputer = (find: typeof findComputer) => {
  findComputer = find;
};

const choiceOf = ({ id, user, usedAt = 0, at }: SavedLogin): LoginChoice => ({ id, user, used: usedAt, at });
const choicesFor = (site: string) => loginsFor(site).map(choiceOf);

async function typeForBot({ agentId, port, page, site }: OpenAsk, login: { user: string; pass: string }) {
  borrow(agentId, true);
  try {
    return await type(port, page, site, login);
  } catch (error) {
    return { state: 'fail', text: (error as Error).message };
  } finally {
    borrow(agentId, false);
  }
}

async function finish(open: OpenAsk, login: SavedLogin, state: string) {
  forgetRefusals(login.id);
  change(login, { usedAt: now() });
  const shot = savePicture(open.id, await picture(open.port));
  if (shot) patchAsk(open, { shot });
  const answer =
    state === 'in'
      ? `Brok signed you in at ${open.site} as ${login.user}. Look at the page to check, then carry on. The browser may offer to save the password: leave that alone.`
      : `Brok typed the login for ${open.site}, and now the page wants a code. Leave it open and call request_takeover so the user can type the code.`;
  endAsk(open, state, answer);
}

async function askAgain(open: OpenAsk, login: SavedLogin, { state, text }: TypingResult) {
  const wasRefused = state === 'stay';
  if (wasRefused) noteRefusal(login.id);
  const fault = wasRefused
    ? 'The page did not let Brok in. The password may be out of date, or the page wants something more.'
    : text!;
  if (open.isUnasked) {
    open.isUnasked = false;
    showAsk(open);
  }
  const next = await look(open.port, open.site).catch(() => null);
  if (next) open.page = next.id;
  patchAsk(open, { status: 'ask', fault, options: choicesFor(open.site), pick: login.id });
}

export async function useLogin(open: OpenAsk, login: SavedLogin) {
  const pass = readPassword(login.id);
  if (!pass) {
    remove(login.id);
    patchAsk(open, {
      status: 'ask',
      options: choicesFor(open.site),
      fault: 'Brok could not open that password any more. Type it again.',
    });
    return;
  }
  patchAsk(open, { status: 'typing', fault: '', user: login.user });
  const result = await typeForBot(open, { user: login.user, pass });
  if (!isOpen(open) && !open.isUnasked) return;
  if (result.state === 'in' || result.state === 'code') await finish(open, login, result.state);
  else await askAgain(open, login, result);
}

async function buildAsk(id: string, why: unknown, port: number, page: SignInPage, botId: string) {
  const known = loginsFor(page.site);
  const unasked = known.find(login => mayTypeUnasked(login, botId));
  const likely = unasked || known.find(({ bots }) => bots.includes(botId)) || known[0];
  const ask: LoginAsk = {
    status: unasked ? 'typing' : 'ask',
    site: page.site,
    host: page.host,
    name: known[0]?.name || nameOfSite(page.site),
    why: String(why || '')
      .trim()
      .slice(0, LONGEST_REASON),
    options: known.map(choiceOf),
    pick: likely?.id || '',
    shot: unasked ? '' : savePicture(id, await picture(port)),
    fault: '',
    auto: !!unasked,
  };
  return { ask, unasked };
}

export async function signIn(agentId: string, { why, site }: { why?: unknown; site?: unknown }) {
  if (typing(agentId)) throw new Error('Brok is already typing a login for you. Wait for it.');
  const port = await findComputer(agentId);
  if (!port) throw new Error('Your computer is not running, so there is no sign in page to use.');
  const page = await look(port, site ? siteOf(String(site)) : '');
  endAsksOf(agentId, 'Replaced by a newer request.');
  const id = rid('sin_');
  const { ask, unasked } = await buildAsk(id, why, port, page, agentId);
  const row = Transcript.append(agentId, {
    id,
    kind: 'send-message',
    message: { type: 'login-ask', ask: { ...ask } },
  });
  return new Promise<string>(resolve => {
    const open: OpenAsk = {
      id,
      agentId,
      row,
      ask,
      resolve,
      port,
      page: page.id,
      site: page.site,
      isUnasked: !!unasked,
    };
    if (unasked) useLogin(open, unasked);
    else showAsk(open);
  });
}

export const cancel = (agentId: string) => endAsksOf(agentId, 'No longer needed.');
