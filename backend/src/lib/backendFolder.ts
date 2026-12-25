import path from 'node:path';

const FOLDER = path.resolve(import.meta.dirname, '../..');

export const inBackend = (...names: string[]): string => path.join(FOLDER, ...names);
export const inPublic = (...names: string[]): string => path.join(FOLDER, 'public', ...names);
