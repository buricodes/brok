import crypto from 'node:crypto';
import path from 'node:path';
import * as Platform from '../../../lib/platform.ts';

export const FOLDER = path.join(Platform.DATA, 'icons');
export const WORK_FOLDER = path.join(FOLDER, 'tmp');

export const nameFrom = (text: string, length: number) =>
  crypto.createHash('sha1').update(text).digest('hex').slice(0, length);
