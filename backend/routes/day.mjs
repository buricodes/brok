import * as AppIcons from '../appicons.mjs';
import * as DayLog from '../day.mjs';
import { OK, page, sendPicture } from './reply.mjs';

const dayOf = ({ input, query }) => input.day || query.get('day') || undefined;
const today = request => ({
  ...DayLog.aggregate(dayOf(request), { full: true }),
  settings: DayLog.settings(),
  firstDay: DayLog.firstDay(),
});

export const open = {
  '/brok/day-page': page('day.html'),
  '/brok/day/icon': async ({ query, res }) =>
    sendPicture(res, await AppIcons.icon(query.get('k')), { type: 'image/png', missing: 'max-age=600' }),
};

export const posts = {
  '/brok/day': today,
  '/brok/day/today': today,
  '/brok/day/samples': ({ input }) => ({ added: DayLog.addSamples(input.samples) }),
  '/brok/day/summary': request => DayLog.summary(dayOf(request), { fresh: !!request.input.fresh }),
  '/brok/day/week': () => DayLog.week(),
  '/brok/day/category': ({ input }) => {
    DayLog.setCategory(input.key, input.category);
    return OK;
  },
  '/brok/day/pause': ({ input }) => ({ paused: DayLog.setPaused(input.paused) }),
  '/brok/day/never': ({ input }) => ({ never: DayLog.setNever(input.apps) }),
  '/brok/day/settings': ({ input }) => DayLog.setSettings(input),
  '/brok/day/forget': ({ input }) => {
    DayLog.forget(input.day);
    return OK;
  },
  '/brok/day/idea': ({ input }) => ({
    state: DayLog.ideaAction(String(input.id || ''), String(input.action || '')),
  }),
  '/brok/day/nudge': ({ input }) => ({
    ok: DayLog.nudgeAction(String(input.id || ''), String(input.action || '')),
  }),
  '/brok/day/seen': request => {
    DayLog.markSeen(dayOf(request));
    return OK;
  },
};
