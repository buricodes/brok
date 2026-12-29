import type { MascotMood } from '@/lib/mascots/index.ts';
import type { ResultCode } from './results.ts';

export interface ThreadLook {
  level?: number;
  slack?: number;
  isFaint?: boolean;
  isDull?: boolean;
  isCut?: boolean;
}

export interface Mood {
  mic: ThreadLook;
  speaker: ThreadLook;
  tilt?: number;
  gaze?: number;
  lid?: number;
  lean?: number;
  size?: number;
  isSwaying?: boolean;
  isParty?: boolean;
  mascot?: MascotMood;
}

function mascotMoodOf({ step, code, isGreeting }: Moment): MascotMood {
  if (step === 'live') return 'listening';
  if (step === 'reply' || isGreeting) return 'talking';
  if (step === 'end' && code) return code === 'good' ? 'done' : 'stuck';
  return 'idle';
}

export interface Moment {
  step: 'idle' | 'live' | 'reply' | 'end';
  code?: ResultCode;
  voiceLevel: number;
  replyLevel: number;
  isGreeting: boolean;
  isMicLow: boolean;
}

const QUIET_VOICE = 0.05;
const RESTING: ThreadLook = { isFaint: true, slack: 10 };
const HANGING: ThreadLook = { isDull: true, slack: 40 };
const CUT: ThreadLook = { isCut: true };

const HAPPY: Mood = { mic: { level: 0.12 }, speaker: { level: 0.12 }, isParty: true, lid: 0.5 };
const UNHEARD: Mood = { mic: { level: 0.12 }, speaker: CUT, tilt: 10, gaze: 3, lid: 1.15 };
const STRAINING: Mood = {
  mic: { level: 0.07, isFaint: true },
  speaker: RESTING,
  tilt: -10,
  gaze: -3,
  lid: 0.45,
  lean: -14,
  size: 1.08,
};
const HEARS_NOTHING: Mood = { mic: HANGING, speaker: RESTING, tilt: -12, gaze: -3 };
const NO_MIC: Mood = { mic: CUT, speaker: RESTING, tilt: 8, lid: 0.45, gaze: -2 };
const PUZZLED: Mood = { mic: { level: 0.5 }, speaker: RESTING, isSwaying: true, tilt: 10, gaze: 1 };
const HUSHED: Mood = { mic: { level: 0.12 }, speaker: HANGING, tilt: 10, gaze: 3 };

const MOOD_AFTER: Record<ResultCode, Mood> = {
  good: HAPPY,
  unheard: UNHEARD,
  low: STRAINING,
  faint: STRAINING,
  unclear: STRAINING,
  silent: HEARS_NOTHING,
  blocked: NO_MIC,
  none: NO_MIC,
  busy: NO_MIC,
  gone: NO_MIC,
  key: PUZZLED,
  refused: PUZZLED,
  offline: PUZZLED,
  down: PUZZLED,
  hushed: HUSHED,
  mute: HUSHED,
};

const murmur = (time: number) =>
  Math.max(0, Math.sin(time * 7) * 0.5 + Math.sin(time * 17) * 0.3 + 0.45) *
  (Math.sin(time * 1.9) < -0.82 ? 0.1 : 1);

function listeningMood({ voiceLevel, isMicLow }: Moment): Mood {
  const loud = Math.min(1, Math.sqrt(voiceLevel) * 1.6);
  const isQuiet = loud < QUIET_VOICE;
  return {
    mic: { level: loud, isFaint: isQuiet, slack: isQuiet ? 10 : 0 },
    speaker: RESTING,
    tilt: -7,
    gaze: -3,
    lid: isMicLow ? 0.6 : 1.1,
    lean: isMicLow ? -14 : 0,
    size: isMicLow ? 1.08 : 1,
  };
}

export const moodOf = (moment: Moment, time: number): Mood => ({
  ...stageMoodOf(moment, time),
  mascot: mascotMoodOf(moment),
});

function stageMoodOf(moment: Moment, time: number): Mood {
  const { step, code, replyLevel, isGreeting } = moment;
  if (step === 'live') return listeningMood(moment);
  if (step === 'reply') return { mic: RESTING, speaker: { level: replyLevel }, tilt: 5, gaze: 3 };
  if (step === 'end' && code) {
    const mood = MOOD_AFTER[code];
    const alive = (look: ThreadLook) => ({ ...look, level: (look.level ?? 0) * murmur(time) });
    return { ...mood, mic: alive(mood.mic), speaker: alive(mood.speaker) };
  }
  if (isGreeting) return { mic: RESTING, speaker: { level: 0.8 * murmur(time) }, gaze: 2.4 };
  return { mic: RESTING, speaker: RESTING };
}
