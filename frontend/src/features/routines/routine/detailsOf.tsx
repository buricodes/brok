import type { Routine, RoutineHold } from '@shared/routines.ts';
import { AppLogo } from '@/components/AppLogo.tsx';
import type { Action } from '../Actions.tsx';
import { momentInWords } from '@/lib/times.ts';
import { openOutside } from '@/lib/openOutside.ts';
import type { PageTools } from '../tools.ts';
import { blockedNote, failedNote, goodNote, missedRuns, placeOf } from './detailWords.ts';
import { isRunning, lastRunOf, tomorrowOr } from './status.ts';
import type { RoutineActions } from './useRoutineActions.ts';

const LOGO_SIZE = 15;

export interface Details {
  title: string;
  note: string;
  isFresh?: boolean;
  hasRoad?: boolean;
  secondNote?: string;
  hasStart?: boolean;
  actions?: Action[];
}

export interface DetailsTools {
  routine: Routine;
  name: string;
  isStarting: boolean;
  isSigningIn: boolean;
  tools: PageTools;
  actions: RoutineActions;
}

function buttonsFor({ routine, isStarting, tools, actions }: DetailsTools) {
  const isOff = isStarting || isRunning(routine);
  const { hold } = routine.look;
  return {
    run: (label: string): Action => ({
      label: isOff ? 'Running' : label,
      isOff,
      onPress: () => actions.run(routine),
    }),
    tryNow: (label: string, look?: Action['look']): Action => ({
      label: isOff ? 'Running' : label,
      look,
      isOff,
      onPress: () => actions.tryNow(routine),
    }),
    page: hold?.url ? [{ label: 'Open the page', onPress: () => openOutside(hold.url) }] : [],
    chat: (label: string, look?: Action['look']): Action => ({
      label,
      look,
      onPress: () => tools.onOpenChat(routine.agentId),
    }),
    pause: (look?: Action['look']): Action => ({
      label: 'Pause',
      look,
      onPress: () => actions.pause(routine),
    }),
    leave: (label: string): Action => ({ label, look: 'link', onPress: () => actions.leave(routine) }),
  };
}

function runningDetails(from: DetailsTools): Details {
  const last = lastRunOf(from.routine);
  if (last?.c)
    return {
      title: `Signed in. ${from.name} is catching up`,
      note: 'It does everything it missed in one go.',
      isFresh: true,
    };
  return {
    title: `${from.name} is on it now`,
    note: `Started ${momentInWords(last?.at ?? 0)}. The result comes to your inbox or the chat.`,
    isFresh: true,
    actions: [buttonsFor(from).chat('Open the chat')],
  };
}

function pausedDetails(from: DetailsTools): Details {
  const last = lastRunOf(from.routine);
  const failed = last?.s === 'failed' && last.why ? `The last run failed: ${last.why} ` : '';
  return {
    title: 'Paused',
    note: `${failed}Nothing runs until you start it again.`,
    actions: [
      { label: 'Start it', look: 'main', onPress: () => from.actions.pause(from.routine) },
      buttonsFor(from).run('Run once'),
    ],
  };
}

function leftAloneDetails(from: DetailsTools, hold: RoutineHold): Details {
  return {
    title: `Left alone until ${tomorrowOr(hold.next ?? 0)}`,
    note: hold.what ?? '',
    isFresh: true,
    actions: [
      { label: 'Try sooner', onPress: () => from.actions.trySooner(from.routine) },
      ...buttonsFor(from).page,
    ],
  };
}

function signedOutDetails(from: DetailsTools, hold: RoutineHold): Details {
  const { routine, name, isSigningIn, tools, actions } = from;
  const place = placeOf(hold);
  const leave = buttonsFor(from).leave('Leave it for now');
  if (hold.app)
    return {
      title: `${place} has signed you out`,
      note: `${hold.mail ? '' : missedRuns(hold)} Once you are signed in, ${name} does the missed work in one go.`,
      actions: [
        {
          label: isSigningIn ? 'Waiting for your browser' : `Sign in to ${place}`,
          look: 'main',
          icon: <AppLogo isPlain kind={hold.app} name={hold.site} size={LOGO_SIZE} />,
          onPress: () => actions.signIn(routine),
        },
        leave,
      ],
    };
  if (hold.mail)
    return {
      title: `${place} does not let Brok in`,
      note: `The password for it stopped working. Connect it again and ${name} reads what came in since then.`,
      actions: [
        {
          label: 'Connect it again',
          look: 'main',
          onPress: () => actions.connectEmail(hold.mail ?? ''),
        },
      ],
    };
  return {
    title: `${name} is signed out of ${place}`,
    note: `${hold.what ?? ''} ${missedRuns(hold)} Sign in on ${name}'s computer, then ${name} does the missed work in one go.`,
    actions: [
      {
        label: `Sign in on ${name}'s computer`,
        look: 'main',
        onPress: () => tools.onTakeOver(routine.agentId),
      },
      { label: 'I have signed in', onPress: () => actions.signedIn(routine) },
      leave,
    ],
  };
}

function blockedDetails(from: DetailsTools, hold: RoutineHold): Details {
  const { tryNow, page, leave } = buttonsFor(from);
  return {
    title: `${hold.site || 'The site'} is turning ${from.name} away`,
    note: `${hold.what ?? ''} ${from.name} leaves a longer pause after each try, so it does not make things worse.`,
    hasRoad: hold.ahead.length > 0,
    secondNote: hold.ahead.length ? '' : blockedNote(from.routine, hold),
    actions: [tryNow('Try now', 'main'), ...page, ...(hold.next ? [leave('Wait until tomorrow')] : [])],
  };
}

function missingDetails(from: DetailsTools, hold: RoutineHold): Details {
  const { tryNow, page, chat, pause } = buttonsFor(from);
  return {
    title: `${from.name} cannot find what it needs${hold.site ? ` on ${hold.site}` : ''}`,
    note: `${hold.what ?? ''} Tell ${from.name} where to look now, or pause this routine.`,
    actions: [chat(`Tell ${from.name}`, 'main'), tryNow('Try again'), ...page, pause('link')],
  };
}

function failedDetails(from: DetailsTools): Details {
  const { tryNow, chat, pause } = buttonsFor(from);
  return {
    title: 'The last run did not finish',
    note: failedNote(from.routine),
    actions: [tryNow('Try now', 'main'), chat('Open the chat'), pause('link')],
  };
}

function goodDetails(from: DetailsTools): Details {
  const { run, chat, pause } = buttonsFor(from);
  const last = lastRunOf(from.routine);
  return {
    title: !last ? 'Has not run yet' : last.c ? 'All caught up' : 'All good',
    note: goodNote(from.routine),
    hasStart: !!from.routine.look.on,
    actions: [run('Run now'), pause(), chat('Open the chat', 'link')],
  };
}

export function detailsOf(from: DetailsTools): Details {
  const { routine } = from;
  const { hold } = routine.look;
  if (isRunning(routine)) return runningDetails(from);
  if (!routine.enabled) return pausedDetails(from);
  if (hold?.skip) return leftAloneDetails(from, hold);
  if (hold?.kind === 'signin') return signedOutDetails(from, hold);
  if (hold?.kind === 'blocked') return blockedDetails(from, hold);
  if (hold?.kind === 'missing') return missingDetails(from, hold);
  if (hold || lastRunOf(routine)?.s === 'failed') return failedDetails(from);
  return goodDetails(from);
}
