import type { MacStep, MacWork } from '../../../../shared/macWork.ts';
import { db, now } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import type { Job } from './types.ts';

const TYPE = 'mac-card';
const MOST_STEPS = 60;

const DOES_NOTHING = new Set(['look', 'wait']);
const whereOf = ({ app, place = '' }: Job['screen']) =>
  [app, place === 'the screen' ? '' : place.replace(/^the /, '')].filter(Boolean).join(', ');

function describeWork(job: Job, status: MacWork['status']): MacWork {
  const isOver = status !== 'working';
  const isWorthShowing = ({ kind, isEarly }: MacStep) => !!kind && !(isEarly && DOES_NOTHING.has(kind));
  const steps = job.acts.filter(
    (act, place) => isWorthShowing(act) || (!isOver && place === job.acts.length - 1),
  );
  return {
    status,
    startedAt: job.acts[0]?.at ?? job.beganAt,
    ...(isOver ? { endedAt: now() } : {}),
    where: whereOf(job.screen),
    isWaiting: !isOver && job.waiting,
    steps: steps.slice(-MOST_STEPS).map(step => ({ ...step })),
  };
}

export function showWork(job: Job, status: MacWork['status'] = 'working') {
  if (!job.acts.length || (job.hearing && !job.hearing.isOver) || (!job.card && job.isDropped)) return;
  const mac = describeWork(job, status);
  if (!mac.steps.length && !job.card) return;
  const message = { type: TYPE, mac };
  const row = job.card && Transcript.find(job.agentId, job.card);
  if (row) Transcript.update(job.agentId, row, { message });
  else if (!job.card) job.card = Transcript.append(job.agentId, { kind: 'send-message', message }).entryId;
}

export function closeOpenCards() {
  for (const [agentId, rows] of Object.entries(db.transcripts || {}))
    for (const row of rows) {
      const { message } = row.body;
      if (message?.type !== TYPE || message.mac?.status !== 'working') continue;
      const mac: MacWork = { ...message.mac, status: 'unfinished', isWaiting: false, endedAt: now() };
      Transcript.update(agentId, row, { message: { type: TYPE, mac } });
    }
}
