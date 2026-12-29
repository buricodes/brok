import type { MacJob, Saying } from '@shared/notch.ts';
import { prepareSpeech } from '@/lib/sound/speech.ts';
import { mac } from '../bridge.ts';
import type { Marking } from '../../drawing/index.ts';
import { waitForReply } from '../conversation/conversation.ts';
import { listening } from '../listening/listening.ts';
import { talk } from '../conversation/talk.ts';
import { notch } from '../state/NotchStore.ts';
import { enter, rest } from '../state/phase.ts';
import { playCue } from '../voice/cues.ts';
import { speakPolitely } from '../voice/lane.ts';
import { play } from '../voice/player.ts';

const LATE_MS = 15_000;
const DRAW_ANYWAY_MS = 4000;
const MOST_KEPT = 60;

export const macWatch = { isStopped: false };

const heard = new Set<unknown>();
let jobId: MacJob['id'] | null = null;
let isGlowing = false;

function drawerFor(marks: unknown) {
  let isDrawn = false;
  return () => {
    if (isDrawn || !marks) return;
    isDrawn = true;
    mac().drawMarks(marks as Marking);
  };
}

function say({ text, marks }: Saying, isLate: boolean) {
  const draw = drawerFor(marks);
  if (isLate) return draw();
  const drawAnyway = setTimeout(draw, DRAW_ANYWAY_MS);
  const speech = prepareSpeech(text);
  listening.giveWay();
  void speakPolitely('mac', async () => {
    clearTimeout(drawAnyway);
    if (!notch.state.news.mac) return speech.abort();
    draw();
    enter('speaking', text);
    await play(speech);
    rest();
  });
}

function takeSayings({ id, said, startedAt }: MacJob) {
  const isLate = jobId !== id && Date.now() - startedAt > LATE_MS;
  for (const saying of said) {
    if (!saying.id || heard.has(saying.id)) continue;
    heard.add(saying.id);
    if (heard.size > MOST_KEPT) heard.delete(heard.values().next().value);
    say(saying, isLate);
  }
}

export function takeMacJob(job?: MacJob | null) {
  if (!!job !== isGlowing) {
    isGlowing = !!job;
    mac().glow(isGlowing);
  }
  if (job) {
    if (talk.awaitsReply) waitForReply();
    takeSayings(job);
    if (job.id !== jobId) {
      playCue('start');
      macWatch.isStopped = false;
    }
    if (job.stopped) macWatch.isStopped = true;
  } else if (jobId !== null && !macWatch.isStopped) playCue('done');
  jobId = job?.id ?? null;
}
