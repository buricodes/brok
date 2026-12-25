import type { DailyTip, LightTip, LongTip, Savings } from '@shared/savings.ts';
import type { SavingsAction } from './useSavings.ts';

export type Tip = Savings['tips'][number];
interface TipButton {
  action: SavingsAction;
  label: string;
  isMain?: boolean;
}
export interface TipContent {
  title: string;
  text?: string;
  isBad?: boolean;
  buttons?: TipButton[];
}

const TRY_AGAIN: TipButton[] = [
  { action: 'save-try', label: 'Try again' },
  { action: 'save-leave', label: 'Leave it' },
];
const startingSmall = (words: string) => words.charAt(0).toLowerCase() + words.slice(1);

export const shareInWords = (share: number) =>
  share > 0 && share < 0.01 ? 'under 1%' : `${Math.round(share * 100)}%`;

export function contentOf(tip: Tip, bot: string): TipContent {
  if (tip.kind === 'daily') return dailyContent(tip, bot);
  if (tip.kind === 'long') return longContent(tip, bot);
  return lightContent(tip, bot);
}

function dailyContent(tip: DailyTip, bot: string): TipContent {
  if (tip.status === 'on')
    return {
      title: `“${tip.name}” now runs ${startingSmall(tip.when ?? '')}`,
      buttons: [{ action: 'save-daily-undo', label: 'Undo' }],
    };
  return {
    title: `${bot}’s “${tip.name}” found nothing ${tip.quiet} times out of ${tip.of}`,
    text: `Once a day would use about ${tip.less} times less.`,
    buttons: [{ action: 'save-daily', label: 'Make it daily' }],
  };
}

function longContent({ status }: LongTip, bot: string): TipContent {
  if (status === 'busy')
    return {
      title: `${bot} is writing down what matters`,
      text: 'Then your chat starts lighter. Everything stays in the chat for you to read.',
    };
  if (status === 'on')
    return {
      title: `Your chat with ${bot} is lighter now`,
      text: `${bot} kept its character, its memories and notes on the work so far.`,
    };
  return {
    title: `Your chat with ${bot} has grown very long`,
    text: `${bot} reads all of it before every answer. It can keep what matters and start lighter.`,
    buttons: [{ action: 'save-fresh', label: 'Start lighter' }],
  };
}

function lightContent(tip: LightTip, bot: string): TipContent {
  const routine = `“${tip.name}”`;
  switch (tip.status) {
    case 'ask':
      return {
        title: `${bot}’s ${routine} is ${shareInWords(tip.share)} of all usage`,
        text: `Every run, ${bot} opens the same pages by hand, about ${tip.steps} steps. A small script can open them without AI, so ${bot} only reads what is new.`,
        buttons: [{ action: 'save-try', label: 'Try it once', isMain: true }],
      };
    case 'writing':
      return {
        title: `${bot} is writing the script for ${routine}`,
        text: 'You can leave this page. A trial run follows, then you decide.',
      };
    case 'trial':
      return {
        title: `Trial run of ${routine}`,
        text: `This is a real run, so ${bot} may post or send what it always does.`,
      };
    case 'ready':
      return {
        title: `The trial run of ${routine} is done`,
        text: `The script found ${tip.trial?.fetched ?? 0} items, ${tip.trial?.fresh ?? 0} of them new. Everything counts as new the first time, so later runs have less to read.`,
        buttons: [
          { action: 'save-use', label: 'Use the lighter way', isMain: true },
          { action: 'save-leave', label: 'Keep it as it is' },
        ],
      };
    case 'on':
      return {
        title: `${routine} runs the lighter way`,
        text: tip.fault
          ? `The script broke last time, so ${bot} did it the old way and is repairing it.`
          : 'If the script ever breaks, the old way takes over.',
        isBad: !!tip.fault,
        buttons: [{ action: 'save-undo', label: 'Undo' }],
      };
    case 'off':
      return {
        title: `${routine} is back to the old way`,
        text: 'The script broke 3 times in a row.',
        buttons: TRY_AGAIN,
      };
    default:
      return {
        title: `The lighter way did not work for ${routine}`,
        text: `${tip.why ?? ''} Nothing about the routine has changed.`,
        isBad: true,
        buttons: TRY_AGAIN,
      };
  }
}
