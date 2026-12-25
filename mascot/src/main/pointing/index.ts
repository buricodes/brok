import type { ServerResponse } from 'node:http';
import { messageOf } from '../lib/log.ts';
import { answerJson } from '../lib/http.ts';
import { grabArea } from './grabArea.ts';
import { pickThing } from './pickThing.ts';

const problemIn = (error: unknown) => ({ error: messageOf(error) });

export const serveGrab = async (_url: URL, _request: unknown, response: ServerResponse) =>
  answerJson(response, await grabArea().catch(problemIn));

export const servePick = async (_url: URL, _request: unknown, response: ServerResponse) =>
  answerJson(response, await pickThing().catch(problemIn));
