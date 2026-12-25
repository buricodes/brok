import { useState, type ReactNode } from 'react';
import { forgottenSchema } from '@shared/brain.ts';
import { postToBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { useSecondPress } from '@/lib/useSecondPress.ts';
import type { Card, TalkCard } from './cards.ts';

const LOUDEST = 320;

interface BrainCardProps {
  card: Card;
  onSend: () => void;
  onCancel: () => void;
  onForgotten: () => void;
}

export function BrainCard({ card, onSend, onCancel, onForgotten }: BrainCardProps) {
  if (card.kind === 'answer')
    return (
      <CardBox about={card.question} name="Brok">
        <Detail>{card.answer}</Detail>
      </CardBox>
    );
  if (card.kind === 'talk')
    return (
      <CardBox about={`Talk to ${card.bot.name}`} name={card.bot.name}>
        <Detail>{card.words}</Detail>
        {card.stage === 'listening' && <Listening card={card} onSend={onSend} onCancel={onCancel} />}
      </CardBox>
    );
  return (
    <CardBox about={card.about} name={card.name}>
      <Detail>{card.detail}</Detail>
      {card.isMemory && <ForgetButton key={card.id} id={card.id} onForgotten={onForgotten} />}
    </CardBox>
  );
}

function CardBox({ about, name, children }: { about: string; name: string; children: ReactNode }) {
  return (
    <div className="absolute bottom-84 left-32 max-w-brain-card rounded-menu border-[.5px] border-track-soft bg-glass-strong px-14 py-12">
      <div className="text-tick leading-20 tracking-kind text-text-faint uppercase">{about}</div>
      <b className="font-semibold">{name}</b>
      {children}
    </div>
  );
}

const Detail = ({ children }: { children: string }) => (
  <div className="mt-4 max-h-140 overflow-hidden whitespace-pre-wrap text-text-soft">{children}</div>
);

const PILL = 'cursor-pointer rounded-pill px-12 py-5 text-detail leading-20 font-medium';
const SOFT = 'bg-track-soft text-text';

function Listening({ card, onSend, onCancel }: { card: TalkCard; onSend: () => void; onCancel: () => void }) {
  return (
    <div className="mt-8 flex items-center gap-10">
      <span className="text-text-soft">Listening…</span>
      <div className="h-4 flex-1 overflow-hidden rounded-line bg-track-soft">
        <i
          style={{ width: `${Math.min(100, card.level * LOUDEST)}%` }}
          className="block h-full bg-text transition-[width] duration-80"
        />
      </div>
      <button type="button" onClick={onSend} className={cn(PILL, 'bg-text text-page')}>
        Send
      </button>
      <button type="button" onClick={onCancel} className={cn(PILL, SOFT)}>
        Cancel
      </button>
    </div>
  );
}

function ForgetButton({ id, onForgotten }: { id: string; onForgotten: () => void }) {
  const { pressed, press } = useSecondPress();
  const [state, setState] = useState<'ready' | 'busy' | 'failed'>('ready');

  async function forget() {
    setState('busy');
    try {
      await postToBrok('/brok/memory', { id, forget: true }, forgottenSchema);
      onForgotten();
    } catch {
      setState('failed');
    }
  }
  const words = pressed ? 'Click again to be sure' : 'Forget this';
  return (
    <button
      type="button"
      disabled={state === 'busy'}
      onClick={() => press(id, () => void forget())}
      className={cn(PILL, SOFT, 'mt-10')}
    >
      {state === 'failed' && !pressed ? 'That did not work. Try again' : words}
    </button>
  );
}
