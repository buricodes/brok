import crypto from 'node:crypto';
import * as Platform from '../../../lib/platform.ts';
import { signIns } from '../repository.ts';
import type { GoogleTokens, PickedFiles, PickEnd, PickFlow } from '../types.ts';
import { hostAddress } from './address.ts';
import { client } from './client.ts';
import { tokensFor } from './tokens.ts';

const PORT = Number(process.env.BROK_PORT || 8799);
const COME_BACK_TO = `http://127.0.0.1:${PORT}/brok/google/back`;
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FILE_TYPES =
  'application/vnd.google-apps.spreadsheet,application/vnd.google-apps.document,application/vnd.google-apps.presentation';
const PICK_WITHIN_MS = 15 * 60_000;
const ANSWER_WITHIN_MS = 20_000;

let flow: PickFlow | null = null;

const isCurrent = (picking: PickFlow) => flow === picking;
function endFlow() {
  const ended = flow!;
  flow = null;
  clearTimeout(ended.timer);
  return ended;
}

export const isPicking = () => !!flow;
export function reopenPicker() {
  if (flow) Platform.open(flow.page);
}
export function cancelPicking() {
  if (flow) endFlow().rej(new Error(''));
}

function pickerAddress(clientId: string, state: string, verifier: string) {
  const address = new URL(`${hostAddress('accounts.google.com')}/o/oauth2/v2/auth`);
  const settings = {
    client_id: clientId,
    redirect_uri: COME_BACK_TO,
    response_type: 'code',
    scope: SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    trigger_onepick: 'true',
    allow_multiple: 'true',
    mimetypes: FILE_TYPES,
    state,
    code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  };
  for (const [name, value] of Object.entries(settings)) address.searchParams.set(name, value);
  return address.href;
}

export function openPicker() {
  const own = client();
  if (!own) throw new Error('Set Google up first.');
  cancelPicking();
  const state = crypto.randomBytes(24).toString('base64url');
  const verifier = crypto.randomBytes(48).toString('base64url');
  const page = pickerAddress(own.id, state, verifier);
  const picked = new Promise<PickedFiles>((res, rej) => {
    const giveUp = () => endFlow().rej(new Error('That took too long. Try again.'));
    flow = { state, verifier, page, client: own, res, rej, timer: setTimeout(giveUp, PICK_WITHIN_MS) };
  });
  picked.catch(() => {});
  Platform.open(page);
  return picked;
}

async function tradeCode(code: string, picking: PickFlow) {
  const tokens = await tokensFor({
    grant_type: 'authorization_code',
    code,
    redirect_uri: COME_BACK_TO,
    client_id: picking.client.id,
    client_secret: picking.client.secret,
    code_verifier: picking.verifier,
  });
  if (tokens.scope && !tokens.scope.split(' ').includes(SCOPE))
    throw new Error(
      'The box for the files you pick was not ticked, so Brok cannot open them. Try again and tick it.',
    );
  return tokens;
}

async function emailOf(tokens: GoogleTokens) {
  const address = `${hostAddress('www.googleapis.com')}/drive/v3/about?fields=user(emailAddress)`;
  const response = await fetch(address, {
    headers: { authorization: `Bearer ${tokens.access}` },
    signal: AbortSignal.timeout(ANSWER_WITHIN_MS),
  });
  const about = (await response.json().catch(() => ({}))) as { user?: { emailAddress?: string } };
  if (!about.user?.emailAddress) throw new Error('Google did not say which account this is. Try again.');
  return about.user.emailAddress;
}

function keepSignIn(email: string, tokens: GoogleTokens, picking: PickFlow) {
  const refresh = tokens.refresh || signIns.read(email)?.refresh || '';
  signIns.write(email, { ...tokens, refresh, client: picking.client });
}

const pickedIds = (query: URLSearchParams) =>
  String(query.get('picked_file_ids') || '')
    .split(',')
    .map(id => id.trim())
    .filter(id => /^[\w-]{10,120}$/.test(id));

const refused = (text: string): PickEnd => ({ ok: false, text });
function stop(picking: PickFlow, text: string) {
  if (isCurrent(picking)) endFlow().rej(new Error(text));
  return refused(text);
}

export async function comeBack(query: URLSearchParams): Promise<PickEnd> {
  const picking = flow;
  if (!picking || picking.used || query.get('state') !== picking.state)
    return refused('This is no longer open. Start again from Brok.');
  picking.used = true;
  const code = query.get('code');
  if (query.get('error') === 'access_denied') return stop(picking, 'You said no, so nothing was added.');
  if (query.get('error') || !code) return stop(picking, 'Google did not finish the sign in. Try again.');
  try {
    const tokens = await tradeCode(code, picking);
    const email = await emailOf(tokens);
    if (!isCurrent(picking)) return refused('You cancelled this in Brok.');
    keepSignIn(email, tokens, picking);
    const ids = pickedIds(query);
    endFlow().res({ email, ids });
    return { ok: true, count: ids.length };
  } catch (error) {
    return stop(picking, (error as Error).message);
  }
}
