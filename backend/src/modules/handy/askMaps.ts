import { VERSION } from '../updates/index.ts';

const WAIT_MS = 12_000;
const TEST_SITE = process.env.BROK_MAPS;
const HEADERS = { 'user-agent': `BrokDesktop/${VERSION}`, 'accept-language': 'en-GB,en;q=0.9' };

export function askMaps(host: string, address: string) {
  const site = TEST_SITE ? `${TEST_SITE}/${host}` : `https://${host}`;
  return fetch(site + address, { headers: HEADERS, signal: AbortSignal.timeout(WAIT_MS) });
}

export async function readMaps<Answer>(host: string, address: string): Promise<Answer> {
  const response = await askMaps(host, address);
  if (!response.ok) throw new Error(`${host} answered ${response.status}`);
  return (await response.json()) as Answer;
}
