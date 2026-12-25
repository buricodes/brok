import { log } from '../../lib/rpc.ts';

export const logCheck = (...words: string[]) => log(new Date().toISOString(), 'APPROVE', ...words);
