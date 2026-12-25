import crypto from 'node:crypto';
import type { Discovered, SignInEnd, SignInFlow, SignInStart } from '../types.ts';
import * as Vault from '../vault.ts';
import { discover } from './discover.ts';
import { safeUrl } from './net.ts';
import { BACK, register } from './register.ts';
import { trade } from './trade.ts';

type Closed = Extract<Discovered, { meta: unknown }>;

const WAIT_MS = Number(process.env.BROK_APP_WAIT_MS) || 10 * 60_000;
const flows = new Map<string, SignInFlow>();

const findFlow = (id: string) => [...flows.values()].find(flow => flow.id === id);
export const waiting = (id: string) => !!findFlow(id);
export const pageOf = (id: string) => findFlow(id)?.page || '';

function end(flow: SignInFlow, error?: Error) {
  if (!flows.delete(flow.state)) return;
  clearTimeout(flow.timer);
  if (error) flow.fail(error);
  else flow.finish();
}

export function cancel(id: string) {
  for (const flow of [...flows.values()]) if (flow.id === id) end(flow, new Error(''));
}

function pageFor(found: Closed, clientId: string, state: string, verifier: string) {
  const page = safeUrl(found.meta.authorization_endpoint);
  const query = {
    response_type: 'code',
    client_id: clientId,
    redirect_uri: BACK,
    state,
    code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
    ...(found.scope ? { scope: found.scope } : {}),
    ...(found.resource ? { resource: found.resource } : {}),
  };
  for (const [name, value] of Object.entries(query)) page.searchParams.set(name, value);
  return page.href;
}

export async function begin(id: string, url: string): Promise<SignInStart> {
  const found = await discover(url);
  if (found.open) return { open: true };
  const { meta, resource } = found;
  const client = await register(meta);
  cancel(id);
  const state = crypto.randomBytes(24).toString('base64url');
  const verifier = crypto.randomBytes(48).toString('base64url');
  const page = pageFor(found, client.id, state, verifier);
  const { promise: done, resolve: finish, reject: fail } = Promise.withResolvers<void>();
  done.catch(() => {});
  const flow: SignInFlow = {
    id,
    state,
    verifier,
    page,
    issuer: meta.issuer || '',
    needsIss: !!meta.authorization_response_iss_parameter_supported,
    auth: { client, token: meta.token_endpoint, revoke: meta.revocation_endpoint || '', resource },
    timer: setTimeout(() => end(flow, new Error('The sign in took too long. Try again.')), WAIT_MS),
    done,
    finish,
    fail,
  };
  flows.set(state, flow);
  return { page, done };
}

const withoutSlash = (url: string) => url.replace(/\/$/, '');

function isFromElsewhere({ issuer, needsIss }: SignInFlow, given: string | null) {
  if (!given) return needsIss;
  return !!issuer && withoutSlash(given) !== withoutSlash(issuer);
}

function faultOf(flow: SignInFlow, query: URLSearchParams) {
  if (isFromElsewhere(flow, query.get('iss')))
    return 'The answer came from the wrong place, so Brok ignored it. Try again.';
  if (query.get('error') === 'access_denied')
    return 'You said no on the sign in page, so nothing was connected.';
  if (query.get('error') || !query.get('code')) return 'The sign in did not go through. Try again.';
  return '';
}

export async function back(query: URLSearchParams): Promise<SignInEnd> {
  const flow = flows.get(query.get('state') || '');
  if (!flow || flow.used)
    return { ok: false, text: 'This sign in is no longer open. Start again from Brok.' };
  flow.used = true;
  const stop = (text: string): SignInEnd => {
    end(flow, new Error(text));
    return { ok: false, id: flow.id, text };
  };
  const fault = faultOf(flow, query);
  if (fault) return stop(fault);
  try {
    const tokens = await trade(flow.auth, {
      grant_type: 'authorization_code',
      code: query.get('code')!,
      redirect_uri: BACK,
      code_verifier: flow.verifier,
    });
    if (!flows.has(flow.state))
      return { ok: false, id: flow.id, text: 'You cancelled this in Brok, so nothing was connected.' };
    Vault.write(flow.id, { ...flow.auth, ...tokens });
    end(flow);
    return { ok: true, id: flow.id };
  } catch (error) {
    return stop((error as Error).message);
  }
}
