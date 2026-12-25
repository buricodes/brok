import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { build } from 'vite';
import { ROOT } from './bundle.mjs';

const TITLES = { notch: 'Brok', stage: 'Brok drawing', bar: 'Ask Brok', anywhere: 'Brok right click' };
const SOURCE = path.join(ROOT, 'mascot/src/windows');
const MADE_FOR = 'chrome140';
const ONLY_OWN_SCRIPTS = "script-src 'self'; object-src 'none'; base-uri 'none'";

const startPage = (name, title) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${ONLY_OWN_SCRIPTS}">
<title>${title}</title>
<link rel="stylesheet" href="${name}.css">
<script defer src="${name}.js"></script>
</head>
<body></body>
</html>
`;

async function buildOne(name, folder) {
  await build({
    configFile: false,
    root: SOURCE,
    logLevel: 'warn',
    publicDir: false,
    plugins: [react(), tailwindcss()],
    define: { 'process.env.NODE_ENV': '"production"' },
    resolve: {
      alias: { '@': path.join(ROOT, 'frontend/src'), '@shared': path.join(ROOT, 'shared') },
    },
    build: {
      outDir: folder,
      emptyOutDir: false,
      target: MADE_FOR,
      cssCodeSplit: false,
      chunkSizeWarningLimit: 2000,
      rolldownOptions: {
        input: { [name]: path.join(SOURCE, name, 'main.tsx') },
        output: {
          format: 'iife',
          entryFileNames: `${name}.js`,
          assetFileNames: `${name}.[ext]`,
          codeSplitting: false,
        },
      },
    },
  });
  fs.writeFileSync(path.join(folder, `${name}.html`), startPage(name, TITLES[name]));
}

export async function buildWindows(folder = path.join(ROOT, 'mascot/dist/windows')) {
  execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', 'mascot/src/windows'], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  fs.rmSync(folder, { recursive: true, force: true });
  await Promise.all(Object.keys(TITLES).map(name => buildOne(name, folder)));
}

if (process.argv[1] === import.meta.filename) await buildWindows();
