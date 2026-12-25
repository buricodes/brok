import type { Step } from '../types.ts';
import { carryOut } from './carryOut.ts';
import { resolveStep } from './resolveStep.ts';
import type { Job } from './types.ts';

const MOST_FIELDS = 30;

function readFields({ fields }: Step) {
  const given = Array.isArray(fields) ? fields : [];
  const usable = given.filter(
    field => field && Number.isFinite(Number(field.n)) && String(field.text ?? '') !== '',
  );
  if (!usable.length) throw new Error('fill needs fields, each with n and text.');
  return usable.slice(0, MOST_FIELDS);
}

export async function fillForm(job: Job, given: Step) {
  const filled = [];
  for (const field of readFields(given)) {
    if (job.stopped) break;
    const step = resolveStep(job, {
      kind: 'type',
      n: Number(field.n),
      text: String(field.text),
      replace: true,
    });
    await carryOut(job, { ...step, kind: 'focus' });
    if (job.stopped) break;
    await carryOut(job, step);
    filled.push(`“${step.label}”`);
  }
  return `filled ${filled.join(', ')}`;
}
