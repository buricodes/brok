import { safeAddress } from './safeAddress.ts';

const OUTSIDE = /^https?:/i;

export const throughBrok = (address = '') =>
  OUTSIDE.test(address)
    ? `/brok/app/outside-picture?link=${encodeURIComponent(address)}`
    : safeAddress(address);
