import { openOutside } from './openOutside.ts';

export function openDirections(address: string, isWalk = false) {
  const query = new URLSearchParams({ daddr: address, ...(isWalk && { dirflg: 'w' }) });
  openOutside(`https://maps.apple.com/?${query}`);
}
