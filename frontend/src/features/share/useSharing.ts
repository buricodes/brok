import { useEffect, useEffectEvent, useState } from 'react';
import {
  packedBotSchema,
  savedBotSchema,
  sharedPartsSchema,
  type BotFile,
  type SavedBot,
  type SharedParts,
} from '@shared/botFile.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

export type SharingStep = 'choose' | 'saved' | 'read' | 'friend';

export interface SharingBot {
  id: string;
  shape: string;
  color: string;
}

export function useSharing(
  { id, shape, color }: SharingBot,
  onSaid: (message: string) => void,
  onTop: () => void,
) {
  const [parts, setParts] = useState<SharedParts>();
  const [sends, setSends] = useState({ skills: true, routines: true });
  const [kept, setKept] = useState<string[]>([]);
  const [step, setStep] = useState<SharingStep>('choose');
  const [file, setFile] = useState<BotFile>();
  const [saved, setSaved] = useState<SavedBot>();
  const [isSaving, setIsSaving] = useState(false);

  const attempt = (work: () => Promise<void>) => work().catch((problem: unknown) => onSaid(wordsOf(problem)));
  const wanted = { id, ...sends, keep: kept, shape, color };

  const look = useEffectEvent(
    () => void attempt(async () => setParts(await callBrok('bot-share', { id }, sharedPartsSchema))),
  );
  useEffect(() => look(), []);

  return {
    parts,
    sends,
    kept,
    step,
    file,
    saved,
    isSaving,
    flip: (part: 'skills' | 'routines') => setSends({ ...sends, [part]: !sends[part] }),
    keep: (thing: string) =>
      setKept(kept.includes(thing) ? kept.filter(one => one !== thing) : [...kept, thing]),
    goTo(next: SharingStep) {
      setStep(next);
      onTop();
    },
    look: (next: 'read' | 'friend') =>
      void attempt(async () => {
        const packed = await callBrok('bot-file', wanted, packedBotSchema);
        setFile(packed.file);
        setStep(next);
        onTop();
      }),
    save() {
      setIsSaving(true);
      void attempt(async () => {
        setSaved(await callBrok('bot-save', wanted, savedBotSchema));
        setStep('saved');
      }).then(() => setIsSaving(false));
    },
    showFile: () =>
      void attempt(async () => {
        await callBrok('reveal', { path: saved?.path }, doneSchema);
      }),
  };
}
export type Sharing = ReturnType<typeof useSharing>;
