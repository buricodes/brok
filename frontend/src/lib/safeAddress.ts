const SAFE = /^(https?:\/\/|\/brok\/|data:image\/)/i;

export const safeAddress = (address = '') => (SAFE.test(address) ? address : '');

export const pictureAddress = (address: string) =>
  address.startsWith('blob:') ? address : safeAddress(address);
