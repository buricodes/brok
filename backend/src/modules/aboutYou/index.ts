import type { AboutYou } from '../../../../shared/aboutYou.ts';
import * as Platform from '../../lib/platform.ts';
import { lines } from './lines.ts';

export { takeFromContacts } from './contacts.ts';
export { addLine, allowBot, dateFor, isPrivate, removeLine, valueFor, writeLine } from './lines.ts';
export { promptNote, TOOLS } from './tools.ts';

export const state = (): AboutYou => ({ lines: lines(), hasContacts: Platform.MAC });
