import path from 'node:path';
import { build } from 'vite';

const ROOT = path.resolve(import.meta.dirname, '../..');

export const buildPageFrame = () =>
  build({
    configFile: false,
    root: ROOT,
    logLevel: 'warn',
    publicDir: false,
    build: {
      outDir: path.join(ROOT, 'backend/public/web'),
      emptyOutDir: false,
      target: 'es2023',
      rolldownOptions: {
        input: { pageframe: path.join(ROOT, 'frontend/src/pageFrame/main.ts') },
        output: { format: 'iife', entryFileNames: 'pageframe.js', codeSplitting: false },
      },
    },
  });

if (process.argv[1] === import.meta.filename) await buildPageFrame();
