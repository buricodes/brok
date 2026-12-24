import { vault } from './vault.mjs';

export const { read, write, remove } = vault('apps.enc', 'Brok Apps');
