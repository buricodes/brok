import { z } from 'zod';

export type WishState = 'open' | 'ok' | 'missing' | 'unsure' | 'left';
export interface Wish {
  words: string;
  look: string;
  state: WishState;
  saw?: string;
  picture?: string;
}
export type CheckState = 'waiting' | 'checking' | 'missing' | 'done' | 'stopped';
export interface Check {
  state: CheckState;
  by: { id: string; name: string };
  wishes: Wish[];
  round: number;
  isFixing?: boolean;
  why?: string;
  open?: { url?: string; path?: string };
}

export const checkSchema = z.object({ agentId: z.string(), rowId: z.string() });
export const checkOpenedSchema = z.object({ asleep: z.boolean().optional() });
