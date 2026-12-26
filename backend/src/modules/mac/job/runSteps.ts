import { askHands } from '../hands.ts';
import type { Step } from '../types.ts';
import { carryOut } from './carryOut.ts';
import { draw, sayLine, teach } from './draw.ts';
import { fillForm } from './fillForm.ts';
import { readWindow, savePicture } from './look.ts';
import { resolveStep } from './resolveStep.ts';
import type { Job } from './types.ts';

interface StepsDone {
  log: string[];
  wantsPicture: boolean;
  hasFailed: boolean;
}

const DONE: Record<string, (step: Step) => string> = {
  open: step => `opened ${step.target}`,
  press: step => `pressed “${step.label}”`,
  focus: step => `cursor in “${step.label}”`,
  type: step => `typed ${step.text!.length} characters${step.html ? ' as formatted text' : ''}`,
  key: step => `pressed ${step.keys}`,
  menu: step => `chose ${step.path!.join(' > ')}`,
  scroll: step => `scrolled ${step.dy! > 0 ? 'down' : 'up'}`,
  find: step => `brought “${step.text}” into view`,
  click: step => `clicked ${step.label || 'there'}`,
  drag: () => 'dragged',
  point: step => `pointed at “${step.label}”`,
  wait: () => 'waited',
};

async function doStep(job: Job, given: Step) {
  if (given.kind === 'look') return 'picture below';
  if (given.kind === 'read') return `all text in the window:\n${await readWindow(job)}`;
  if (given.kind === 'capture') return savePicture(job, given.label);
  if (given.kind === 'say') return sayLine(job, given.text);
  const step = resolveStep(job, given);
  if (step.kind === 'draw') return draw(job, step);
  if (step.kind === 'show') return teach(job, step);
  if (given.kind === 'fill') return fillForm(job, given);
  if (step.kind === 'type' && step.n !== undefined) await carryOut(job, { ...step, kind: 'focus' });
  if (!job.stopped) await carryOut(job, step);
  return job.stopped ? '' : DONE[step.kind]!(step);
}

export async function runSteps(job: Job, steps: Step[]): Promise<StepsDone> {
  const done: StepsDone = { log: [], wantsPicture: false, hasFailed: false };
  for (const [index, step] of steps.entries()) {
    if (job.stopped) break;
    const position = index + 1;
    try {
      done.log.push(`${position}. ${await doStep(job, step)}`);
      if (step.kind === 'look') done.wantsPicture = true;
    } catch (error) {
      done.hasFailed = true;
      done.log.push(`${position}. failed: ${(error as Error).message}`);
      if (position < steps.length) done.log.push('The steps after it were not done.');
      break;
    }
  }
  await askHands('handBack').catch(() => {});
  return done;
}
