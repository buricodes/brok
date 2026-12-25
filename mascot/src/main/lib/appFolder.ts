import path from 'node:path';

export const APP_FOLDER = path.join(__dirname, '..');

export const inAppFolder = (name: string) => path.join(APP_FOLDER, name);
export const preloadFile = (name: string) => path.join(__dirname, 'preload', `${name}.cjs`);
export const pageFile = (name: string) => inAppFolder(`dist/windows/${name}.html`);
