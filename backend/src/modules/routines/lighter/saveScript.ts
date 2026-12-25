import { routineWith, save } from '../repository.ts';
import { runScript } from './computer.ts';
import { withoutTricks } from './items.ts';
import { writeScript } from './repository.ts';

const SHORTEST_SCRIPT = 20;
const LONGEST_SCRIPT = 60_000;
const ITEMS_SHOWN = 3;

function askedRoutine(agentId: string, id: string) {
  const routine = routineWith(id);
  if (routine?.agentId !== agentId) throw new Error('That is not one of your routines.');
  if (routine.lighter?.status !== 'writing' && !routine.lighter?.fault)
    throw new Error('The user has not asked for a script for this routine.');
  return routine;
}

export async function saveScript(
  agentId: string,
  { routine_id: id, script: given }: { routine_id: string; script?: string },
) {
  const routine = askedRoutine(agentId, id);
  const script = String(given || '');
  if (script.length < SHORTEST_SCRIPT || script.length > LONGEST_SCRIPT)
    throw new Error('Send the whole Python script, at most 60000 characters.');
  const items = await runScript(routine, script);
  if (!items.length)
    throw new Error('It ran but found no items. Look at what the page really shows and fix the script.');
  writeScript(routine, script);
  delete routine.lighter!.fault;
  delete routine.lighter!.breaks;
  save();
  const shown = items.slice(0, ITEMS_SHOWN).map(item => withoutTricks(agentId, item));
  return `Saved. It ran and found ${items.length} items. The first three, so you can check that id and text are right:\n${JSON.stringify(shown, null, 1)}\nIf these look wrong, send a better script. Otherwise you are done.`;
}
