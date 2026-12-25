import type { ServerResponse } from 'node:http';
import { iconOf } from './icons/icon.ts';
import { markSeen } from './evening.ts';
import { forgetDay } from './forget.ts';
import { fullReportOf } from './fullReport.ts';
import { chooseIdea } from './ideas.ts';
import { answerNudge } from './nudges.ts';
import { firstDay } from './repository.ts';
import { addSamples } from './samples.ts';
import { setCategory, setNever, setPaused, setSettings, settings } from './settings.ts';
import { summaryOf } from './summary.ts';
import { today } from './time.ts';
import { week } from './week.ts';
import { OK, sendPicture } from '../../lib/reply.ts';
import type { NewSettings } from './types.ts';

interface Posted<Input> {
  input: Input;
}
interface DayRequest {
  input: { day?: string };
  query: URLSearchParams;
}
interface PictureRequest {
  query: URLSearchParams;
  res: ServerResponse;
}
interface Choice {
  id?: unknown;
  action?: unknown;
}

const dayOf = ({ input, query }: DayRequest) => input.day || query.get('day') || today();
const report = (request: DayRequest) => ({
  ...fullReportOf(dayOf(request)),
  settings: settings(),
  firstDay: firstDay(),
});

export const open = {
  '/brok/day/icon': async ({ query, res }: PictureRequest) =>
    sendPicture(res, await iconOf(query.get('k')), { type: 'image/png', missing: 'max-age=600' }),
};

export const posts = {
  '/brok/day': report,
  '/brok/day/today': report,
  '/brok/day/samples': ({ input }: Posted<{ samples?: unknown }>) => ({
    added: addSamples(input.samples),
  }),
  '/brok/day/summary': (request: DayRequest & Posted<{ fresh?: unknown }>) =>
    summaryOf(dayOf(request), { fresh: !!request.input.fresh }),
  '/brok/day/week': () => week(),
  '/brok/day/category': ({ input }: Posted<{ key?: unknown; category?: unknown }>) => {
    setCategory(input.key, input.category);
    return OK;
  },
  '/brok/day/pause': ({ input }: Posted<{ paused?: unknown }>) => ({
    paused: setPaused(input.paused),
  }),
  '/brok/day/never': ({ input }: Posted<{ apps?: unknown[] }>) => ({ never: setNever(input.apps) }),
  '/brok/day/settings': ({ input }: Posted<NewSettings>) => setSettings(input),
  '/brok/day/forget': ({ input }: Posted<{ day?: string }>) => {
    forgetDay(input.day);
    return OK;
  },
  '/brok/day/idea': ({ input }: Posted<Choice>) => ({
    state: chooseIdea(String(input.id || ''), String(input.action || '')),
  }),
  '/brok/day/nudge': ({ input }: Posted<Choice>) => ({
    ok: answerNudge(String(input.id || ''), String(input.action || '')),
  }),
  '/brok/day/seen': (request: DayRequest) => {
    markSeen(dayOf(request));
    return OK;
  },
};
