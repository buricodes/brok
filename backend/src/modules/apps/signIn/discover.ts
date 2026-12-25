import type { Discovered, ProtectedResource, SignInServer } from '../types.ts';
import { PROTOCOL, reach, readJson, safeUrl } from './net.ts';

const ENDPOINTS = ['authorization_endpoint', 'token_endpoint', 'registration_endpoint'] as const;

const pathOf = (url: URL) => url.pathname.replace(/\/$/, '');

const knock = (url: string) =>
  reach(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: 'Brok', version: '1.0' } },
    }),
  });

async function findResource(url: URL, challenge: string) {
  const named = challenge.match(/resource_metadata="?([^",\s]+)/)?.[1];
  const places = [
    named,
    `${url.origin}/.well-known/oauth-protected-resource${pathOf(url)}`,
    `${url.origin}/.well-known/oauth-protected-resource`,
  ];
  let resource: ProtectedResource | null = null;
  for (const place of places) {
    if (!place) continue;
    resource = await readJson<ProtectedResource>(place);
    if (resource?.authorization_servers?.length) break;
  }
  return resource;
}

async function findServer(issuer: string) {
  const url = safeUrl(issuer);
  const path = pathOf(url);
  const places = [
    `${url.origin}/.well-known/oauth-authorization-server${path}`,
    `${url.origin}/.well-known/openid-configuration${path}`,
    `${url.origin}${path}/.well-known/openid-configuration`,
    `${url.origin}/.well-known/oauth-authorization-server`,
  ];
  for (const place of places) {
    const server = await readJson<SignInServer>(place);
    if (server?.authorization_endpoint && server.token_endpoint) return server;
  }
  throw new Error('Its sign in page could not be found.');
}

function checkServer(server: SignInServer) {
  const challenges = server.code_challenge_methods_supported;
  if (challenges && !challenges.includes('S256'))
    throw new Error('Its sign in is too old to be safe, so Brok does not use it.');
  for (const endpoint of ENDPOINTS) if (server[endpoint]) safeUrl(server[endpoint]);
}

function scopeFor(challenge: string, resource: ProtectedResource | null, server: SignInServer) {
  const named = challenge.match(/scope="([^"]+)"/)?.[1]?.split(' ');
  const scopes = named || resource?.scopes_supported || [];
  if (server.scopes_supported?.includes('offline_access') && !scopes.includes('offline_access'))
    scopes.push('offline_access');
  return scopes.join(' ');
}

export async function discover(link: string): Promise<Discovered> {
  const url = safeUrl(link);
  const response = await knock(link);
  if (response.status >= 500) throw new Error('It is not answering just now. Try again in a minute.');
  const challenge = response.headers.get('www-authenticate') || '';
  response.body?.cancel().catch(() => {});
  const resource = await findResource(url, challenge);
  const issuer = resource?.authorization_servers?.[0];
  const hasServers = !!resource?.authorization_servers?.length;
  if (response.ok && !hasServers) return { open: true };
  if (response.status !== 401 && response.status !== 403 && !hasServers)
    throw new Error('That link does not lead to an app Brok can use.');
  const meta = await findServer(issuer || url.origin);
  checkServer(meta);
  return { meta, resource: resource?.resource || link, scope: scopeFor(challenge, resource, meta) };
}
