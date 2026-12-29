import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';
import { lastOtherApp, OUR_APPS, recentApps } from '../focus/lastApp.ts';
import { createHands } from '../hands/index.ts';
import { messageOf, writeLog } from '../lib/log.ts';
import { openScreenSettings } from '../lib/openSettings.ts';
import { macHelper } from '../native/index.ts';
import { showCard } from '../notch/cards.ts';
import { showMarks, showPointer } from '../notch/drawing.ts';
import { panelRect } from '../notch/mouse.ts';
import { askForAccessibility } from '../permissions/accessibility.ts';
import { answerJson, readJson } from '../lib/http.ts';
import { anything } from '../lib/read.ts';
import { pointedLately } from './resting.ts';

const MISSING = { error: 'The notch app is missing its Mac helper.' };

const askedSchema = z.object({ op: z.string().default(''), args: anything });
const problemSchema = z.object({ error: z.string() });

const hands =
  macHelper &&
  createHands({
    brokkit: macHelper,
    selfIds: OUR_APPS,
    lastOther: lastOtherApp,
    recent: recentApps,
    show: showPointer,
    mark: showMarks,
    panelRect,
    card: showCard,
    pointing: pointedLately,
  });

export const isUsingMac = () => !!hands?.isWorking();

async function run(op: string, args: unknown) {
  if (!hands) return MISSING;
  try {
    return await hands.run(op, args);
  } catch (error) {
    writeLog(`hands ${op}: ${messageOf(error)}`);
    return { error: messageOf(error) };
  }
}

export async function serveHands(_url: URL, request: IncomingMessage, response: ServerResponse) {
  const { op, args } = askedSchema.parse(await readJson(request));
  const answer = await run(op, args);
  const problem = problemSchema.safeParse(answer).data?.error;
  if (problem === 'accessibility') askForAccessibility();
  if (problem === 'screen') openScreenSettings();
  answerJson(response, answer);
}

export { listenForPointing } from './resting.ts';
