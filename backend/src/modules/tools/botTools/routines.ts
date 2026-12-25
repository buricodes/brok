import * as Conditions from '../../routines/conditions.ts';
import { Mishaps } from '../../routines/index.ts';
import * as Routines from '../../routines/index.ts';
import type { Mishap } from '../../routines/types.ts';
import { routineRuns } from '../wiring.ts';
import { NO_INPUT, text } from './schema.ts';
import type { BotTool, RoutineEdit, RoutineWish } from '../types.ts';

const CONDITION = {
  type: 'object',
  description:
    'Only for "@email" and "@webhook": start only when this fits. It is checked without AI, so use it whenever the user cares about some of the emails and not all. For email: from (addresses, domains or names), known (true: only people the user has written to), file (true: only with an attachment), about (words, any of them, in the subject or first lines). For a web link: about (words in what was sent).',
  properties: {
    from: { type: 'array', items: { type: 'string' } },
    known: { type: 'boolean' },
    file: { type: 'boolean' },
    about: { type: 'array', items: { type: 'string' } },
  },
};

export const createRoutine: BotTool = {
  name: 'create_routine',
  description:
    'Create a routine: a prompt you will run on your own on a schedule (for example a morning briefing). Schedules: a standard 5-field cron expression in the user\'s local time (it covers chosen days and time windows: "0 9 * * 1-5" weekdays at 9:00, "*/30 9-17 * * 1-5" every 30 minutes from 9 to 6 on weekdays, "0 18 * * 0,6" weekends at 18:00); "@morning" once a day when the user first opens their Mac (best for morning briefings and inbox checks); "@once 2026-11-28T15:00" one time at a local date and time, for reminders (it switches itself off after running); "@email" whenever new email arrives in any connected inbox, or "@email name@example.com" for one inbox (checked every 5 minutes; the new emails are listed when you run, so react to them instead of re-reading the inbox). "@webhook" whenever its private web link is called by another app or service (the user gets the link and its key in the chat; you never see the key, and the call\'s content is given to you when you run). A run is skipped while the last one is still going, and a failed run is tried again, with longer pauses when a site turns you away. Missed runs while the Mac slept run once on wake.',
  inputSchema: {
    type: 'object',
    required: ['name', 'prompt', 'schedule'],
    properties: {
      name: text('Short name shown to the user'),
      prompt: text('What you should do each time it runs, written as instructions to yourself'),
      schedule: text('5-field cron, "@morning", "@once YYYY-MM-DDTHH:MM", "@email [address]" or "@webhook"'),
      only_when: CONDITION,
      description: text('Optional human description of when it runs'),
    },
  },
  run: (agentId: string, wish: RoutineWish) => {
    const routine = Routines.create(agentId, { ...wish, when: wish.only_when });
    const next = Routines.nextRun(routine.schedule);
    const condition = routine.when ? `, only ${Conditions.say(routine.when)}` : '';
    const nextRun = next ? ` Next run: ${new Date(next).toString()}` : '';
    return `Created routine ${routine.id}: “${routine.name}”, ${routine.triggerDescription}${condition}.${nextRun}`;
  },
};

export const runProblem: BotTool = {
  name: 'run_problem',
  description:
    'Only during a routine: report that this run could not do its job, so Brok waits longer before the next try or asks the user to sign in. Call it once, then stop trying that site. Not for finding nothing new, that is a normal run.',
  inputSchema: {
    type: 'object',
    required: ['kind', 'what'],
    properties: {
      kind: {
        type: 'string',
        enum: Mishaps.KINDS,
        description:
          'blocked: the site turned you away. signin: you are signed out. missing: the page or file is gone. error: anything else',
      },
      what: text('One plain sentence for the user, without technical words'),
      site: text('Name of the site, for example Reddit'),
      url: text('The page, if there is one'),
    },
  },
  run: (agentId: string, problem: Partial<Mishap>) => {
    if (!routineRuns.has(agentId)) return 'This is not a routine run. Tell the user in the chat instead.';
    Mishaps.tell(agentId, problem);
    return problem.kind === 'signin'
      ? 'Noted. The user is asked to sign in, and the routine catches up after that. End this run now.'
      : 'Noted. Brok tries again later, with longer pauses. End this run now.';
  },
};

export const listRoutines: BotTool = {
  name: 'list_routines',
  description: 'List your routines.',
  inputSchema: NO_INPUT,
  run: (agentId: string) => JSON.stringify(Routines.forAgent(agentId).map(Routines.record), null, 1),
};

export const updateRoutine: BotTool = {
  name: 'update_routine',
  description: 'Change a routine (name, prompt, schedule, or enabled).',
  inputSchema: {
    type: 'object',
    required: ['id'],
    properties: {
      id: text('Routine id'),
      name: text(''),
      prompt: text(''),
      schedule: text('5-field cron, "@morning", "@once YYYY-MM-DDTHH:MM", "@email [address]" or "@webhook"'),
      only_when: { ...CONDITION, description: CONDITION.description + ' Pass {} to remove the condition.' },
      enabled: { type: 'boolean' },
    },
  },
  run: (agentId: string, { id, name, prompt, schedule, enabled, only_when }: RoutineEdit) => {
    const change = { name, prompt, schedule, isEnabled: enabled, when: only_when };
    return `Updated “${Routines.update(id, change).name}”.`;
  },
};

export const deleteRoutine: BotTool = {
  name: 'delete_routine',
  description: 'Delete a routine.',
  inputSchema: { type: 'object', required: ['id'], properties: { id: text('Routine id') } },
  run: (agentId: string, { id }: { id: string }) => {
    Routines.remove(id);
    return 'Deleted.';
  },
};
