import fs from 'node:fs';
import type { RecentEmail } from './types.ts';

const file = process.env.BROK_MAIL_STAND;

export const standIn: { list: RecentEmail[]; known: string[] } | null = file
  ? JSON.parse(fs.readFileSync(file, 'utf8'))
  : null;
