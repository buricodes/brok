import { safeAddress } from './safeAddress.ts';

export function openOutside(address: string | null | undefined) {
  const safe = safeAddress(address ?? '');
  if (safe) window.open(safe, '_blank', 'noopener,noreferrer');
}
