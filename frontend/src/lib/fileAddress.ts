import { safeAddress } from './safeAddress.ts';

const HAS_ADDRESS = /^(https?|data):/i;

export const isLocalFile = (place: string) => !HAS_ADDRESS.test(place);
export const fileAddress = (place = '') =>
  isLocalFile(place) ? `/brok/app/file?path=${encodeURIComponent(place)}` : safeAddress(place);
