import path from 'node:path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';
import { liveWindow } from './live-window.mts';

const here = import.meta.dirname;

export default defineConfig({
  root: here,
  base: '/brok/web/',
  plugins: [react(), tailwindcss(), liveWindow()],
  resolve: {
    alias: { '@': path.join(here, 'src'), '@shared': path.join(here, '../shared') },
  },
  build: {
    chunkSizeWarningLimit: 2000,
    outDir: path.join(here, '../backend/public/web'),
    emptyOutDir: true,
    target: 'es2023',
    cssCodeSplit: false,
    rolldownOptions: {
      input: path.join(here, 'index.html'),
      output: { entryFileNames: 'brok.js', assetFileNames: 'brok.[ext]' },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', '../shared/**/*.test.ts', '../mascot/src/windows/**/*.test.{ts,tsx}'],
  },
});
