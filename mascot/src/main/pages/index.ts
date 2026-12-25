import type { IncomingMessage, ServerResponse } from 'node:http';
import { readAs } from '../lib/read.ts';
import { answerJson, readText } from '../lib/http.ts';
import { checkOwnPage } from './check.ts';
import { readWebsite } from './reader.ts';
import { saveOwnPage } from './save.ts';
import { checkSchema, saveSchema, signInSchema, wishSchema } from './schema.ts';
import { signIn } from './signIn.ts';

function oneAtATime<Order, Result>(work: (order: Order) => Promise<Result>) {
  let last: Promise<unknown> = Promise.resolve();
  return (order: Order) => {
    const next = last.then(() => work(order));
    last = next.catch(() => {});
    return next;
  };
}

const saveInTurn = oneAtATime(saveOwnPage);
const readInTurn = oneAtATime(readWebsite);

async function workOn(pathname: string, order: unknown) {
  if (pathname === '/page/signin') return signIn(readAs(signInSchema, order));
  if (pathname === '/page/check') return checkOwnPage(readAs(checkSchema, order));
  if (pathname === '/page/save') return saveInTurn(readAs(saveSchema, order));
  return readInTurn(readAs(wishSchema, order));
}

export async function servePage(url: URL, request: IncomingMessage, response: ServerResponse) {
  const text = await readText(request);
  const answer = await Promise.resolve()
    .then(() => workOn(url.pathname, JSON.parse(text)))
    .catch(() => ({ error: 'fail' }));
  if (!response.destroyed) answerJson(response, answer);
}
