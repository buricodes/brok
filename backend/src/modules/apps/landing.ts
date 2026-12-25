import { CATALOG } from './catalog.ts';
import { fullName } from './names.ts';
import { connectedApps } from './repository.ts';
import * as SignIn from './signIn/index.ts';

function nameOf(id: string) {
  const app = connectedApps()[id];
  return (app && fullName(app)) || CATALOG.find(known => known.id === id)?.name || 'The app';
}

export async function landing(query: URLSearchParams) {
  const { ok, id, text } = await SignIn.back(query);
  return {
    ok,
    title: ok ? `${id ? nameOf(id) : ''} is connected` : 'Nothing was connected',
    text: ok ? 'You can close this page and go back to Brok.' : text,
  };
}
