import fs from 'node:fs';

export const ANSWERED = Symbol('answered');
export const OK = { ok: true };

export class Refusal extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function sendJson(res, value, status = 200) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(value));
}

export function page(file, headers = {}) {
  return ({ res }) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', ...headers });
    res.end(fs.readFileSync(new URL(`../${file}`, import.meta.url)));
    return ANSWERED;
  };
}

export function sendPicture(res, file, { type, missing }) {
  if (file) {
    res.writeHead(200, { 'content-type': type, 'cache-control': 'max-age=86400' });
    res.end(fs.readFileSync(file));
  } else {
    res.writeHead(404, { 'cache-control': missing });
    res.end();
  }
  return ANSWERED;
}
