import type { Routine, RunReason } from '../types.ts';

const REASON_WORDS: Record<RunReason, (routine: Routine) => string> = {
  schedule: routine => `scheduled: ${routine.triggerDescription}`,
  email: () => 'triggered by new email',
  webhook: () => 'triggered by its web link',
  retry: () => 'a retry, the last run failed',
  caught: () => 'catching up after a sign in',
  trial: () => 'a trial of the lighter way, and a real run',
  manual: () => 'run on request',
};
const FRESH_SESSION =
  'This run is a fresh session: your earlier chat is not loaded. Rely on your memories, skills and the files in your folder for context, and save anything the next run needs (seen items, progress) there.';
const WHEN_TURNED_AWAY =
  'If a website turns you away (too many visits, a check for humans, access refused) or you find you are signed out of something you need, do not keep trying: call run_problem once and end the run with one line on what you still managed.';

function lastReports({ recent = [] }: Routine) {
  const reports = recent
    .filter(({ said }) => said)
    .map(({ at, ok, said }) => `- ${new Date(at).toLocaleString()}${ok ? '' : ' (failed)'}: ${said}`);
  return reports.length ? `What your last runs of this routine reported:\n${reports.join('\n')}` : '';
}

export const openingOf = (routine: Routine, why: RunReason, extra: string) =>
  [
    `[Brok routine “${routine.name}” is running now (${REASON_WORDS[why](routine)}).]`,
    extra,
    FRESH_SESSION,
    lastReports(routine),
    WHEN_TURNED_AWAY,
    routine.prompt,
  ]
    .filter(Boolean)
    .join('\n\n');
