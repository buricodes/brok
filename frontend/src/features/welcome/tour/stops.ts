import type { Welcome } from '@shared/welcome.ts';

export type Side = 'up' | 'down' | 'left' | 'right';

export interface TourStop {
  at: string;
  side: Side;
  title: string;
  text: string;
  page?: string;
  marksAll?: boolean;
  isExample?: boolean;
  isNotch?: boolean;
  liveText?: string;
}

const STOPS: TourStop[] = [
  {
    at: '[data-composer]',
    side: 'up',
    title: 'Ask in plain words',
    text: 'This goes to Brok. No commands to learn: say what you want as you would to a colleague.',
  },
  {
    at: '[data-tour=shared-out]',
    side: 'right',
    isExample: true,
    title: 'Brok shares out the work',
    text: 'You see who is doing what, step by step. Then the answer comes back here, in one place.',
  },
  {
    at: 'aside [data-agent]',
    marksAll: true,
    side: 'right',
    title: 'This is your team',
    text: 'It starts with Brok, and new Bots show up here. Click a Bot to talk to it yourself, or right click to change its look. A pink dot means it is busy.',
  },
  {
    at: '[data-tour=new-bot]',
    side: 'right',
    title: 'Hire someone new',
    text: 'Give your Bot a name, a face and a job. Or tell Brok what you need, and Brok makes one.',
  },
  {
    at: '#topright [data-side=computer]',
    side: 'left',
    title: 'Watch them work',
    text: "Look at a Bot's own screen while it works. Take over when you want, then hand it back.",
  },
  {
    page: 'tasks',
    at: '#page [data-tour=hand-over]',
    side: 'down',
    title: 'They stop when they need you',
    text: 'Hand over a job here and walk away. Anything only you can decide waits on this page.',
  },
  {
    page: 'routines',
    at: 'aside [data-page=routines]',
    side: 'right',
    title: 'Some jobs run by themselves',
    text: 'Every morning, every Monday, or when an email arrives. Ask any Bot to do something regularly.',
  },
  {
    page: 'inbox',
    at: 'aside [data-page=inbox]',
    side: 'right',
    title: 'Nothing gets lost',
    text: 'While you are away, results and questions wait here. A red number tells you how many.',
  },
  {
    isNotch: true,
    at: '[data-tour=notch]',
    side: 'down',
    title: 'Brok is always up here',
    text: 'Move to the top of your screen to see who is busy. Click to talk.',
    liveText:
      'Look at the top of your screen: I just opened. Any time you want me, move your mouse up there. Click to talk.',
  },
];

export const stopsFor = ({ mac }: Pick<Welcome, 'mac'>) => STOPS.filter(stop => mac || !stop.isNotch);
