import { z } from 'zod';
import { closeStream, MicrophoneError, openMicrophone } from '@/lib/sound/microphone.ts';
import { isYesOrNo } from '../asks/asks.ts';
import { leaveConversation, restConversation, isStillComing } from '../conversation/conversation.ts';
import { talk } from '../conversation/talk.ts';
import { takeWords } from '../conversation/takeWords.ts';
import { prepareTyping, typeHeard } from '../dictation/dictation.ts';
import { dropFault, showFault } from '../news/notices.ts';
import { hushPop } from '../news/popping.ts';
import { notch } from '../state/NotchStore.ts';
import { enter, rest, showHeard } from '../state/phase.ts';
import { read, tell } from '../state/post.ts';
import { newTurn, startEarly } from '../macWork/startEarly.ts';
import type { Notice } from '../state/types.ts';
import { ClipTurn } from './ClipTurn.ts';
import { FAULTS } from './faults.ts';
import { LiveTurn, type TurnHooks } from './LiveTurn.ts';
import { TurnEnd } from './TurnEnd.ts';

const LONGEST_HOLD_MS = 180_000;
const NOTHING = { isDictating: false, isCommand: false, isRecording: false };

const voiceSchema = z.object({ live: z.boolean().nullish(), able: z.boolean().nullish() });
const readVoice = () => read('/brok/stt-token', voiceSchema).catch(() => ({ live: false, able: null }));

function startWords() {
  const { isCommand, isDictating } = notch.state;
  if (isCommand) return 'Say what to do…';
  return isDictating ? 'Dictating…' : 'Listening…';
}
function askInView() {
  const { view, pending } = notch.state;
  const [shown] = view === 'ask' || view === 'open' ? pending : [];
  if (shown && isYesOrNo(shown)) return shown;
  return pending.find(({ kind }) => kind === 'approval') ?? null;
}
function prepareTalk() {
  hushPop();
  talk.answersFor = askInView();
  newTurn();
  void tell('/brok/mac/warm');
}

class Listening {
  releases = 0;
  private turn: ClipTurn | LiveTurn | null = null;
  private isStopWanted = false;
  private holdTimer: ReturnType<typeof setTimeout> | undefined;

  get isBusy() {
    return notch.state.isRecording || notch.state.isTyping;
  }

  async start() {
    if (this.isBusy) return;
    dropFault();
    const { isDictating, isHeld } = notch.state;
    this.isStopWanted = false;
    clearTimeout(this.holdTimer);
    if (isHeld) this.holdTimer = setTimeout(() => this.endHold(), LONGEST_HOLD_MS);
    if (isDictating) prepareTyping();
    else prepareTalk();
    enter('listening', startWords(), { isRecording: true });
    const fault = await this.open();
    if (fault) return this.stopFor(fault);
    if (this.isStopWanted) return this.stop();
    if (talk.queue.length) this.giveWay();
  }

  async stop() {
    const { turn } = this;
    if (!turn) {
      this.isStopWanted = true;
      return;
    }
    this.turn = null;
    enter('thinking', notch.state.isDictating ? 'Typing…' : 'Got it…');
    const { text, fault } = await turn.finish();
    if (fault && !text && !talk.discardsNext) return this.stopFor(fault);
    notch.change({ isRecording: false });
    takeWords(text.trim());
  }

  giveWay() {
    const { isConversation, isDictating, isHeld } = notch.state;
    if (!this.turn || this.turn.hasHeard || !isConversation || isDictating || isHeld) return;
    this.turn.drop();
    this.turn = null;
    enter('thinking', '', { isRecording: false });
  }

  endHold() {
    this.releases++;
    clearTimeout(this.holdTimer);
    const { isRecording, isHeld } = notch.state;
    if (isRecording && isHeld) void this.stop();
  }

  private async open() {
    const readingVoice = readVoice();
    try {
      const microphone = await openMicrophone();
      const { live, able } = await readingVoice;
      if (able === false) {
        closeStream(microphone.stream);
        return FAULTS.key;
      }
      const { isHeld, isDictating } = notch.state;
      const { isFollowUp } = talk;
      const isPatient = isStillComing;
      const isLive = !!live;
      const turnEnd = new TurnEnd({ isHeld, isFollowUp, isLive, isPatient, canEndQuickly: !isDictating });
      const Turn = isLive ? LiveTurn : ClipTurn;
      this.turn = new Turn(microphone, turnEnd, this.hooks(isFollowUp, !isDictating));
      return null;
    } catch (error) {
      return FAULTS[error instanceof MicrophoneError ? error.code : 'busy'];
    }
  }

  private hooks = (isFollowUp: boolean, isTalk: boolean): TurnHooks => ({
    isFollowUp,
    isTalk,
    onWords: (all, partial) => {
      showHeard(typeHeard(all, partial), partial);
      if (isTalk) startEarly(all);
    },
    onOver: over => {
      if (!this.turn) return;
      if (over === 'silent') {
        talk.discardsNext = true;
        if (!isStillComing()) restConversation();
      }
      void this.stop();
    },
  });

  private stopFor(fault: Notice) {
    prepareTyping();
    this.isStopWanted = false;
    Object.assign(talk, { discardsNext: false, isFollowUp: false, answersFor: null });
    if (notch.state.isConversation) leaveConversation();
    notch.change(NOTHING);
    rest();
    void showFault(fault);
  }
}

export const listening = new Listening();
