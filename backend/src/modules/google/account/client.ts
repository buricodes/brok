import * as KeyStore from '../../../lib/keystore.ts';
import type { GoogleClient } from '../types.ts';

const SERVICE = 'Brok Google';
const ENTRY = 'client';

interface ClientKeys {
  client_id?: string;
  client_secret?: string;
}
interface ClientFile {
  installed?: ClientKeys;
  web?: ClientKeys;
}

export const client = (): GoogleClient | null => {
  const [id, secret] = KeyStore.read(SERVICE, ENTRY).split('|');
  return id ? { id, secret: secret || '' } : null;
};

function parseFile(text: string): ClientFile {
  try {
    const file = JSON.parse(text) as ClientFile;
    return { installed: file.installed, web: file.web };
  } catch {
    throw new Error('Google’s file could not be read. Paste all of it.');
  }
}

function clientInFile(text: string): GoogleClient {
  const { installed, web } = parseFile(text);
  if (web) throw new Error('That one is for a website. Make one of the kind Desktop app.');
  return { id: installed?.client_id || '', secret: installed?.client_secret || '' };
}

export function setClient(given: { id?: unknown; secret?: unknown }) {
  const typed = String(given.id || '').trim();
  const { id, secret } = typed.startsWith('{')
    ? clientInFile(typed)
    : { id: typed, secret: String(given.secret || '').trim() };
  if (!/^[\w.-]+\.apps\.googleusercontent\.com$/.test(id))
    throw new Error('The client ID ends with .apps.googleusercontent.com.');
  if (!/^[\w-]{8,200}$/.test(secret)) throw new Error('Paste the client secret as well.');
  KeyStore.write(SERVICE, ENTRY, `${id}|${secret}`);
}

export const dropClient = () => KeyStore.remove(SERVICE, ENTRY);
