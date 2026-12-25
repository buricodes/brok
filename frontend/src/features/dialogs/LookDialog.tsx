import { useRef, useState } from 'react';
import { callBrok } from '@/lib/api.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import type { Look } from '@/components/LookPicker.tsx';
import { BotDialog, QuietButton } from './BotDialog.tsx';
import { surprisingLook, whoSharesLook, type NamedLook } from './looks.ts';

const POP: Keyframe[] = [
  { transform: 'scale(.86) rotate(-8deg)' },
  { transform: 'scale(1.08) rotate(4deg)', offset: 0.45 },
  { transform: 'none' },
];

interface LookDialogProps {
  bot: NamedLook & { id: string };
  others: NamedLook[];
  onSaved: (name: string) => void;
  onProblem: (problem: string) => void;
  onClose: () => void;
}

export function LookDialog({ bot, others, onSaved, onProblem, onClose }: LookDialogProps) {
  const [name, setName] = useState(bot.name);
  const [look, setLook] = useState<Look>({ shape: bot.shape, color: bot.color });
  const [isBusy, setIsBusy] = useState(false);
  const face = useRef<HTMLDivElement>(null);

  function choose(next: Look) {
    setLook(next);
    if (!prefersLessMotion())
      face.current?.animate(POP, { duration: 380, easing: 'cubic-bezier(.23,1,.32,1)' });
  }
  async function save() {
    setIsBusy(true);
    try {
      await callBrok('bot-update', { id: bot.id, name: name.trim(), ...look }, doneSchema);
      onSaved(name.trim());
    } catch (problem) {
      onProblem(wordsOf(problem));
      setIsBusy(false);
    }
  }

  return (
    <BotDialog
      heading={`Change how ${bot.name} looks`}
      confirm="Save"
      faceName="look"
      face={face}
      name={name}
      look={look}
      note={whoSharesLook(look, others)}
      isBusy={isBusy}
      onName={setName}
      onLook={choose}
      onConfirm={() => void save()}
      onClose={onClose}
    >
      <QuietButton onClick={() => choose(surprisingLook(look, others))}>Surprise me</QuietButton>
    </BotDialog>
  );
}
