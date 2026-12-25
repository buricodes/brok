import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  dictationSchema,
  voicesSchema,
  voiceStatusSchema,
  type Dictation,
  type VoiceStatus,
  type WritingStyle,
} from '@shared/voice.ts';
import { callBrok, getFromBrok, postToBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

const USUAL_VOICE = 'flux-cole-en';
export const USUAL_SPEED = 1.1;
const STATUS = ['voice-status'];
const DICTATION = ['dictation'];

export const useVoiceStatus = () =>
  useQuery({ queryKey: STATUS, queryFn: () => getFromBrok('/brok/status', voiceStatusSchema) });

export const useVoices = () =>
  useQuery({ queryKey: ['voices'], queryFn: () => postToBrok('/brok/voice-check', {}, voicesSchema) });

export const voiceInUse = ({ voice }: VoiceStatus) => voice.voiceId ?? USUAL_VOICE;

export const isFastVoice = (id: string) => id.startsWith('flux-');

export function useChooseVoice(onProblem: (message: string) => void) {
  const queries = useQueryClient();
  return (voiceId: string) => {
    queries.setQueryData<VoiceStatus>(STATUS, last => last && { ...last, voice: { ...last.voice, voiceId } });
    postToBrok('/brok/config', { deepgramVoice: voiceId }, doneSchema).catch(problem =>
      onProblem(wordsOf(problem)),
    );
  };
}

export function useChangeSpeed(onProblem: (message: string) => void) {
  const queries = useQueryClient();
  return (speed: number) => {
    queries.setQueryData<VoiceStatus>(STATUS, last => last && { ...last, voice: { ...last.voice, speed } });
    postToBrok('/brok/config', { deepgramSpeed: speed }, doneSchema).catch(problem =>
      onProblem(wordsOf(problem)),
    );
  };
}

export interface DictationChange {
  polish?: boolean;
  sounds?: boolean;
  styles?: { messages?: WritingStyle; email?: WritingStyle; other?: WritingStyle };
}

export function useDictation(onProblem: (message: string) => void) {
  const queries = useQueryClient();
  const { data } = useQuery({ queryKey: DICTATION, queryFn: () => callBrok('prefs', {}, dictationSchema) });
  async function change(next: DictationChange) {
    try {
      const saved = await callBrok('prefs', next, dictationSchema);
      queries.setQueryData<Dictation>(DICTATION, saved);
    } catch (problem) {
      onProblem(wordsOf(problem));
    }
  }
  return { dictation: data, change };
}
