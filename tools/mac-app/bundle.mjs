import path from 'node:path';
import { build } from 'vite';

export const ROOT = path.resolve(import.meta.dirname, '../..');

const MADE_FOR = 'node24';

export function bundle(entry, outFile) {
  return build({
    configFile: false,
    root: ROOT,
    logLevel: 'warn',
    ssr: { noExternal: true, external: ['electron'], target: 'node' },
    build: {
      ssr: path.join(ROOT, entry),
      outDir: path.dirname(path.resolve(ROOT, outFile)),
      emptyOutDir: false,
      minify: false,
      target: MADE_FOR,
      rolldownOptions: {
        external: ['electron'],
        output: { format: 'cjs', entryFileNames: path.basename(outFile), codeSplitting: false },
      },
    },
  });
}
