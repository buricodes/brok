import type { AppClient, SignInServer } from '../types.ts';
import { reach } from './net.ts';

interface RegisteredClient {
  client_id?: string;
  client_secret?: string;
  token_endpoint_auth_method?: string;
}

const PORT = Number(process.env.BROK_PORT || 8799);
const WAYS = ['none', 'client_secret_post', 'client_secret_basic'];

export const BACK = `http://127.0.0.1:${PORT}/brok/apps/back`;

export async function register(server: SignInServer): Promise<AppClient> {
  if (!server.registration_endpoint)
    throw new Error(
      'This app does not let Brok sign in by itself. If it gives you a key, add it under Your own servers.',
    );
  const offered = server.token_endpoint_auth_methods_supported || ['client_secret_basic'];
  const how = WAYS.find(way => offered.includes(way)) || 'none';
  const response = await reach(server.registration_endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      client_name: 'Brok',
      redirect_uris: [BACK],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: how,
    }),
  });
  const client = (await response.json().catch(() => null)) as RegisteredClient | null;
  if (!response.ok || !client?.client_id)
    throw new Error(
      'This app only lets assistants in that it has approved, and Brok is not one of them yet.',
    );
  return {
    id: client.client_id,
    secret: client.client_secret || '',
    how: client.token_endpoint_auth_method || how,
  };
}
