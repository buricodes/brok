import { askHands } from '../hands.ts';
import type { Step } from '../types.ts';
import { showWork } from './card.ts';
import { carryOut } from './carryOut.ts';
import { draw, sayLine, teach } from './draw.ts';
import { holdBack, noteEarly } from './early/holdBack.ts';
import { copyPage } from './copyPage.ts';
import { throughDropdown } from './dropdown.ts';
import { fillForm } from './fillForm.ts';
import { closeUpOf, readWindow, savePicture } from './look.ts';
import { meetNamed, noteUnseen } from './named.ts';
import { resolveStep } from './resolveStep.ts';
import { saveFile } from './saveFile.ts';
import type { Job } from './types.ts';
import { noteWay } from './ways.ts';

export interface StepsDone {
  log: string[];
  wantsPicture: boolean;
  hasFailed: boolean;
}

const ONLY_LOOKS = new Set(['look', 'read', 'copy']);
const JUDGED_LATER = new Set(['open', 'find', 'scroll', 'wait', 'press', 'focus', 'type', 'key', 'fill']);
const DONE: Record<string, (step: Step) => string> = {
  open: step => `opened ${step.target}`,
  place: step => `moved the window to the ${step.screen || 'free'} screen, and it is there now`,
  quit: step => `quit ${step.app}`,
  press: step => `pressed “${step.label}”`,
  focus: step => `cursor in “${step.label}”`,
  type: step => `typed ${step.text!.length} characters${step.html ? ' as formatted text' : ''}`,
  key: step => `${step.ms ? 'held' : 'pressed'} ${step.keys}`,
  menu: step => `chose ${step.path!.join(' > ')}`,
  scroll: step => `scrolled ${step.dy! > 0 ? 'down' : 'up'}`,
  find: step => `brought “${step.text}” into view`,
  click: step => `clicked ${step.label || 'there'}`,
  drag: () => 'dragged',
  point: step => `pointed at “${step.label}”`,
  wait: () => 'waited',
};

function noteKind(job: Job, { kind }: Step) {
  const act = job.acts.at(-1);
  if (!act || act.kind) return;
  act.kind = kind;
  if (ONLY_LOOKS.has(kind)) noteEarly(job);
  showWork(job);
}

async function doStep(job: Job, given: Step) {
  if (!ONLY_LOOKS.has(given.kind) && !JUDGED_LATER.has(given.kind)) await holdBack(job);
  if (job.stopped) return '';
  noteKind(job, given);
  const chosen = await throughDropdown(job, given);
  if (chosen !== null) return chosen;
  if (given.kind === 'look') {
    job.closeUp = closeUpOf(job, given);
    return job.closeUp ? 'close-up below' : 'picture below';
  }
  if (given.kind === 'read') return `all text in the window:\n${await readWindow(job)}`;
  if (given.kind === 'copy') return copyPage(job);
  if (given.kind === 'save') return saveFile(job, given);
  if (given.kind === 'capture') return savePicture(job, given.label);
  if (given.kind === 'say') return sayLine(job, given.text);
  const step = resolveStep(job, given.kind === 'fill' ? given : await meetNamed(job, given));
  if (step.kind === 'draw') return draw(job, step);
  if (step.kind === 'show') return teach(job, step);
  if (given.kind === 'fill') return fillForm(job, given);
  if (step.kind === 'type' && step.n !== undefined) await carryOut(job, { ...step, kind: 'focus' });
  if (!job.stopped) await carryOut(job, step);
  if (job.stopped) return '';
  noteWay(job, step);
  noteUnseen(job, step);
  if (step.kind === 'open') job.hasOpened = true;
  return DONE[step.kind]!(step);
}

export async function runSteps(job: Job, steps: Iterable<Step> | AsyncIterable<Step>): Promise<StepsDone> {
  const done: StepsDone = { log: [], wantsPicture: false, hasFailed: false };
  let position = 0;
  let isSkipping = false;
  for await (const step of steps) {
    if (job.stopped) break;
    if (done.hasFailed || (job.isToldMore && position)) {
      isSkipping = true;
      continue;
    }
    position++;
    try {
      done.log.push(`${position}. ${await doStep(job, step)}`);
      if (step.kind === 'look') done.wantsPicture = true;
    } catch (error) {
      done.hasFailed = true;
      done.log.push(`${position}. failed: ${(error as Error).message}`);
    }
  }
  if (isSkipping) done.log.push('The steps after it were not done.');
  await askHands('handBack').catch(() => {});
  return done;
}
