import { mascotPost } from '../../../lib/notchLink.ts';
import { Fault } from '../../webRead/index.ts';
import { blockedFault, goneFault, isBlocked, isGone, signInFault, wasSentToSignIn } from './refusals.ts';
import type { PageAsked, WindowReading } from '../types.ts';

const TIMEOUT_MS = 90_000;
const FEW_PARTS = 4;
const TROUBLE: Record<string, string> = {
  local: 'Brok only watches pages on the internet, not addresses on this computer or home network.',
  offline: 'The page could not be reached.',
  slow: 'The page took too long to answer.',
};

function isWall({ parts, status, found, text }: WindowReading, wantsPart: boolean) {
  if (parts && parts.length >= FEW_PARTS) return false;
  if (found && !wantsPart) return isBlocked(status, text);
  return status >= 400 && isBlocked(status, '');
}

export async function readInWindow(asked: PageAsked, extra = {}): Promise<WindowReading> {
  const { url, part = '', sig = '', number } = asked;
  const question = { url, path: part, sig, number: !!number, ...extra };
  const answer = await mascotPost('/page', question, { timeoutMs: TIMEOUT_MS });
  const page = (await answer.json()) as WindowReading;
  if (page.error) throw new Fault(page.error, TROUBLE[page.error] || 'The page did not answer.');
  if (isGone(page.status)) throw goneFault();
  if (isWall(page, !!part)) throw blockedFault();
  if (wasSentToSignIn(url!, page.url) || (!page.found && page.password)) throw signInFault();
  return { ...page, lost: !page.found };
}
