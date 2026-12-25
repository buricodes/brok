import type { Plugin, ViteDevServer } from 'vite';

const PORT = 9985;
const PRACTICE = process.env.BROK_PRACTICE_URL || 'http://127.0.0.1:9980';
const REAL_BROK_PORT = '8799';
const START = `import { injectIntoGlobalHook } from '/brok/web/@react-refresh';
injectIntoGlobalHook(window);
window.$RefreshReg$ = () => {};
window.$RefreshSig$ = () => type => type;`;
const PAGE_FILES: Record<string, [type: string, content: string]> = {
  '/brok/web/start.js': ['text/javascript', START],
  '/brok/web/brok.js': [
    'text/javascript',
    `import '/brok/web/@vite/client';\nimport '/brok/web/start.js';\nimport '/brok/web/src/app/main.tsx';`,
  ],
  '/brok/web/brok.css': ['text/css', ''],
};

function answerForPage(server: ViteDevServer) {
  server.middlewares.use((request, response, next) => {
    const file = PAGE_FILES[request.url ?? ''];
    if (!file) return next();
    response.setHeader('content-type', file[0]);
    response.end(file[1]);
  });
}

export function liveWindow(): Plugin {
  return {
    name: 'brok-live-window',
    apply: 'serve',
    config() {
      if (new URL(PRACTICE).port === REAL_BROK_PORT)
        throw new Error('Use a practice Brok, never the real one.');
      return {
        server: {
          host: '127.0.0.1',
          port: PORT,
          strictPort: true,
          proxy: { '^/(?!brok/web/)': { target: PRACTICE, ws: true } },
        },
      };
    },
    configureServer: answerForPage,
  };
}
