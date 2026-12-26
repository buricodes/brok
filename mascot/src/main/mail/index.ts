import type { IncomingMessage, ServerResponse } from 'node:http';
import { messageOf, writeLog } from '../lib/log.ts';
import { openDiskSettings } from '../lib/openSettings.ts';
import { readAs } from '../lib/read.ts';
import { answerJson, answerNothing, readJson } from '../lib/http.ts';
import { mailAccounts } from './accounts.ts';
import { draftMail, draftProblem, draftSchema } from './draft.ts';
import { mailAccess } from './files.ts';
import { recentMail } from './recent.ts';
import { mailSource } from './source.ts';

const MOST_HOURS = 17_520;
const USUAL_HOURS = 24;
const MOST_MAILS = 1000;
const USUAL_MAILS = 40;

async function serveDraft(request: IncomingMessage, response: ServerResponse) {
  const problem = await draftMail(readAs(draftSchema, await readJson(request)));
  if (!problem) return answerJson(response, { ok: true });
  writeLog(`mail draft failed: ${problem}`);
  if (/not allowed|-1743/i.test(problem)) return answerJson(response, {}, 403);
  answerJson(response, { error: draftProblem(problem) }, 500);
}

function serveSource(id: number, response: ServerResponse) {
  const source = mailSource(id);
  if (!source) return answerNothing(response, 404);
  response.writeHead(200, { 'content-type': 'message/rfc822' });
  response.end(source);
}

function answerFrom({ pathname, searchParams }: URL, response: ServerResponse) {
  const access = mailAccess();
  if (access === 'denied') {
    openDiskSettings();
    return answerNothing(response, 403);
  }
  const wantsAccounts = searchParams.has('stats');
  if (access === 'none') return answerJson(response, wantsAccounts ? { accounts: [] } : []);
  if (pathname === '/mail/message') return serveSource(Number(searchParams.get('id')), response);
  if (wantsAccounts) return answerJson(response, { accounts: mailAccounts() });
  const recent = recentMail({
    account: searchParams.get('account') || '',
    hours: Math.min(MOST_HOURS, Math.max(1, Number(searchParams.get('hours')) || USUAL_HOURS)),
    limit: Math.min(MOST_MAILS, Number(searchParams.get('limit')) || USUAL_MAILS),
  });
  answerJson(response, recent);
}

export async function serveMail(url: URL, request: IncomingMessage, response: ServerResponse) {
  try {
    if (url.pathname === '/mail/draft' && request.method === 'POST') await serveDraft(request, response);
    else answerFrom(url, response);
  } catch (error) {
    writeLog(`mail failed: ${messageOf(error)}`);
    answerNothing(response, 500);
  }
}
