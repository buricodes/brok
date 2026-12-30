import { shortCommandIn } from '@shared/shortCommands.ts';
import { isFinishedSentence } from '../talk/words.ts';

const LEAST_LOUD = { live: 0.012, clip: 0.0625 };
const SILENCE_MS = 2000;
const QUICK_MS = 750;
const SHORT_COMMAND_MS = 500;
const LONGEST_MS = 120_000;
const NOTHING_HEARD_MS = 8000;
const FOLLOW_UP_MS = 7000;
const PATIENT_MS = 60_000;

export type TurnOver = 'said' | 'silent' | null;

interface TurnRules {
  isHeld: boolean;
  isFollowUp: boolean;
  canEndQuickly: boolean;
  isLive: boolean;
  isPatient?: () => boolean;
}

export class TurnEnd {
  hasHeard = false;
  readonly startedAt = Date.now();
  private lastSoundAt = 0;
  private readonly rules: TurnRules;

  constructor(rules: TurnRules) {
    this.rules = rules;
  }

  noteWords() {
    this.hasHeard = true;
    this.lastSoundAt = Date.now();
  }

  judge(peak: number, words: { certain: string; isOpen: boolean }): TurnOver {
    const now = Date.now();
    const isLoud = peak > (this.rules.isLive ? LEAST_LOUD.live : LEAST_LOUD.clip);
    if (isLoud) this.noteWords();
    if (this.rules.isHeld) return null;
    const lasted = now - this.startedAt;
    if (lasted > LONGEST_MS) return 'said';
    if (!this.hasHeard) return this.judgeSilence(lasted);
    const quietFor = now - this.lastSoundAt;
    if (isLoud || quietFor <= SHORT_COMMAND_MS) return null;
    if (this.rules.canEndQuickly && shortCommandIn(words.certain)) return 'said';
    if (quietFor <= QUICK_MS) return null;
    const isFinished = this.rules.canEndQuickly && !words.isOpen && isFinishedSentence(words.certain);
    return quietFor > SILENCE_MS || isFinished ? 'said' : null;
  }

  private judgeSilence(lasted: number): TurnOver {
    if (this.rules.isFollowUp)
      return lasted > (this.rules.isPatient?.() ? PATIENT_MS : FOLLOW_UP_MS) ? 'silent' : null;
    return this.rules.isLive && lasted > NOTHING_HEARD_MS ? 'said' : null;
  }
}
