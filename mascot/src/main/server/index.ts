import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { answerNothing } from '../lib/http.ts';
import { writeLog } from '../lib/log.ts';
import { findRoute } from './routes.ts';

const PORT = 8798;
const TOKEN_FILE = path.join(os.homedir(), 'Library/Application Support/Brok/mascot.token');

const token = crypto.randomBytes(24).toString('base64url');

function saveToken() {
  try {
    fs.mkdirSync(path.dirname(TOKEN_FILE), { recursive: true });
    fs.writeFileSync(TOKEN_FILE, token, { mode: 0o600 });
  } catch {}
}

export async function answerRequest(request: IncomingMessage, response: ServerResponse, key: string) {
  if (request.headers.authorization !== `Bearer ${key}`) return answerNothing(response, 404);
  try {
    const url = new URL(request.url ?? '', 'http://x');
    await findRoute(url.pathname, request.method)(url, request, response);
  } catch (error) {
    writeLog(`request failed: ${(error as Error).message}`);
    if (response.headersSent) response.end();
    else answerNothing(response, 500);
  }
}

export function startServer() {
  const server = http.createServer((request, response) => answerRequest(request, response, token));
  server.on('error', error => writeLog(`screen server: ${error.message}`));
  server.listen(PORT, '127.0.0.1', saveToken);
}
