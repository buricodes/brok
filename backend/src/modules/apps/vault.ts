import { vault } from '../../lib/vault.ts';
import type { SavedSignIn } from './types.ts';

interface SignInVault {
  read(id: string): SavedSignIn | null;
  write(id: string, value: SavedSignIn): void;
  remove(id: string): void;
}
export const { read, write, remove } = vault('apps.enc', 'Brok Apps') as SignInVault;
