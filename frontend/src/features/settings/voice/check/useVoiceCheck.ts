import { useEffect, useMemo, useState } from 'react';
import { useStore } from '@/lib/Store.ts';
import { moodOf } from './mood.ts';
import { LOW_LEVEL } from './sound.ts';
import { facePlaceOf, threadTopOf } from './stageLayout.ts';
import type { Drags, ThreadsSource } from './threads/animateThreads.ts';
import { VoiceCheck } from './VoiceCheck.ts';

interface VoiceCheckOptions {
  onGoTo: (page: string) => void;
  onProblem: (message: string) => void;
}

function threadsOf(check: VoiceCheck, drags: Drags): ThreadsSource {
  const { devices } = check;
  return {
    drags,
    facePlace: width => facePlaceOf(devices.state, width),
    threadTop: side => threadTopOf(devices.state, side),
    words: side => (side === 'mic' ? check.state.words : check.state.said),
    mood: time =>
      moodOf(
        {
          step: check.state.step,
          code: check.state.result?.code,
          voiceLevel: check.voiceLevel,
          replyLevel: check.replyLevel,
          isGreeting: check.isGreeting,
          isMicLow: (devices.inUse('mic')?.level ?? LOW_LEVEL) < LOW_LEVEL,
        },
        time,
      ),
  };
}

export function useVoiceCheck(options: VoiceCheckOptions) {
  const [check] = useState(() => new VoiceCheck(options));
  const threads = useMemo(() => threadsOf(check, { mic: null, speaker: null }), [check]);
  useEffect(() => {
    check.open();
    return () => check.close();
  }, [check]);
  return { check, threads, state: useStore(check), sound: useStore(check.devices) };
}
