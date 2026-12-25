import { LINE } from './line.ts';
import { inUse, LOW_LEVEL, type Sound } from './sound.ts';

export type ResultCode =
  | 'good'
  | 'unheard'
  | 'low'
  | 'silent'
  | 'faint'
  | 'unclear'
  | 'blocked'
  | 'none'
  | 'busy'
  | 'gone'
  | 'key'
  | 'refused'
  | 'offline'
  | 'down'
  | 'mute'
  | 'hushed';

export interface Result {
  code: ResultCode;
  at: Date;
  bestMic: string;
  name?: string;
  level?: number;
  words?: number;
}

export type CheckAction =
  | 'again'
  | 'done'
  | 'unheard'
  | 'replay'
  | 'keys'
  | 'allow'
  | 'louder'
  | 'volume'
  | 'mic'
  | 'speaker'
  | 'report';

export interface ResultButton {
  label: string;
  action: CheckAction;
  device?: string;
}
interface Description {
  title: string;
  text: string;
  buttons: ResultButton[];
}
interface Around {
  sound: Sound;
  isAllowed: boolean;
}

const AGAIN: ResultButton = { label: 'Try again', action: 'again' };
const REPORT: ResultButton = { label: 'Copy a report', action: 'report' };
const ADD_KEY: ResultButton = { label: 'Add a key', action: 'keys' };
const micButton = (name: string): ResultButton => ({ label: `Use ${name}`, action: 'mic', device: name });

export const nearerSpeaker = ({ speaker }: Sound) =>
  speaker.find(({ kind, isInUse }) => kind === 'builtin' && !isInUse) ??
  speaker.find(({ kind, isInUse }) => !isInUse && ['usb', 'bluetooth', 'other'].includes(kind));

function describeUnheard({ sound }: Around): Description {
  const speaker = inUse(sound.speaker);
  const other = nearerSpeaker(sound);
  const again: ResultButton = { label: 'Play it again', action: 'replay' };
  const monitor = speaker?.kind === 'monitor' ? ', which is a monitor' : '';
  const isLow = !!speaker && speaker.level !== null && speaker.level < LOW_LEVEL;
  const volume = isLow ? `, and its volume is only ${speaker.level}%` : '';
  return {
    title: 'Brok answered, but not where you are',
    text: speaker ? `The sound went to ${speaker.name}${monitor}${volume}.` : 'No speaker is connected.',
    buttons: other ? [{ label: `Use ${other.name}`, action: 'speaker', device: other.name }, again] : [again],
  };
}

function describeBlocked({ sound, isAllowed }: Around): Description {
  if (sound.saved.mac === false)
    return {
      title: 'Your computer is not letting Brok listen',
      text: 'Allow the microphone for Brok in your system settings, then try again.',
      buttons: [AGAIN, REPORT],
    };
  if (isAllowed)
    return {
      title: 'Your Mac needs Brok to start again',
      text: 'The microphone is allowed now. Quit Brok and open it again, then run this test.',
      buttons: [AGAIN, REPORT],
    };
  return {
    title: 'Your Mac is not letting Brok listen',
    text: 'Switch on Brok in the list that opens. The test carries on by itself.',
    buttons: [{ label: 'Open System Settings', action: 'allow' }, REPORT],
  };
}

const DESCRIPTIONS: Record<ResultCode, (result: Result, around: Around) => Description> = {
  good: ({ words = 0, name }) => ({
    title: 'You two are good to go',
    text: `Brok heard ${words >= LINE.length - 1 ? 'every word' : 'you'}, and answered through ${name}.`,
    buttons: [
      { label: 'Done', action: 'done' },
      { label: 'I did not hear Brok', action: 'unheard' },
    ],
  }),
  unheard: (_, around) => describeUnheard(around),
  low: ({ level, words, bestMic }) => ({
    title: `Your microphone is turned down to ${level}%`,
    text: `${words ? `Brok only caught ${words} of ${LINE.length} words.` : 'Brok could not make out any words.'}${bestMic ? ` ${bestMic} picks you up much better.` : ''}`,
    buttons: [{ label: 'Turn it up', action: 'louder' }, bestMic ? micButton(bestMic) : REPORT],
  }),
  silent: ({ name, bestMic }) => ({
    title: `${name} is silent`,
    text: bestMic
      ? `No sound is coming from it at all. ${bestMic} hears you well.`
      : 'No sound is coming from it at all. Check that it is plugged in and not muted, or choose another one above.',
    buttons: [bestMic ? micButton(bestMic) : AGAIN, REPORT],
  }),
  faint: ({ name, bestMic }) => ({
    title: 'Brok can barely hear you',
    text: bestMic
      ? `${bestMic} picks you up much better.`
      : `Move closer to ${name}, or turn it up on the device itself.`,
    buttons: bestMic ? [micButton(bestMic), AGAIN] : [AGAIN, REPORT],
  }),
  unclear: ({ bestMic }) => ({
    title: 'Brok did not catch that',
    text: bestMic
      ? `${bestMic} picks you up more clearly.`
      : 'Read the line out loud, close to the microphone.',
    buttons: [AGAIN, bestMic ? micButton(bestMic) : REPORT],
  }),
  blocked: (_, around) => describeBlocked(around),
  none: () => ({
    title: 'No microphone is connected',
    text: 'Plug one in, and it shows up here by itself.',
    buttons: [AGAIN, REPORT],
  }),
  busy: () => ({
    title: 'The microphone could not be opened',
    text: 'Another app may be using it. Close that app, or choose another microphone above.',
    buttons: [AGAIN, REPORT],
  }),
  gone: ({ name }, { sound }) => {
    const mic = inUse(sound.mic);
    return {
      title: `${name} was unplugged`,
      text: mic ? `Brok listens to ${mic.name} now.` : 'Plug it back in, or connect another microphone.',
      buttons: [AGAIN],
    };
  },
  key: () => ({
    title: 'Brok hears you, but cannot write it down',
    text: 'Turning your voice into words needs a Deepgram key, and there is none yet.',
    buttons: [ADD_KEY, REPORT],
  }),
  refused: () => ({
    title: 'Deepgram did not accept your key',
    text: 'Brok uses Deepgram to turn your voice into words. Copy the key again and replace the old one.',
    buttons: [{ label: 'Change the key', action: 'keys' }, REPORT],
  }),
  offline: () => ({
    title: 'Brok is offline',
    text: 'Your voice is turned into words online. Check your internet, then try again.',
    buttons: [AGAIN, REPORT],
  }),
  down: () => ({
    title: 'Deepgram is not answering',
    text: 'Your microphone works. The service that turns your voice into words does not answer right now. Try again in a few minutes.',
    buttons: [AGAIN, REPORT],
  }),
  mute: () => ({
    title: 'Brok hears you, but has no voice yet',
    text: 'Brok needs a Deepgram key to speak.',
    buttons: [ADD_KEY, REPORT],
  }),
  hushed: ({ name }) => ({
    title: 'Your speaker is turned all the way down',
    text: `Brok heard you, but ${name} is at 0%.`,
    buttons: [{ label: 'Turn it up', action: 'volume' }, REPORT],
  }),
};

export const describe = (result: Result, around: Around) => DESCRIPTIONS[result.code](result, around);
