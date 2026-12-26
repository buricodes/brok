import { useEffect, useRef, useState } from 'react';
import type { BrainNode } from '@shared/brain.ts';
import { AskBar } from './AskBar.tsx';
import { BotDot } from './BotDot.tsx';
import { BrainCard } from './BrainCard.tsx';
import { starCard, type Card } from './cards.ts';
import type { Star } from './sky/Graph.ts';
import { useBrain } from './useBrain.ts';
import { usePointer } from './usePointer.ts';
import { useQuestion } from './useQuestion.ts';
import { useTalk } from './useTalk.ts';

const COUNTED = [
  ['bot', 'Bots'],
  ['memory', 'memories'],
  ['item', 'library items'],
  ['routine', 'routines'],
  ['note', 'updates'],
] as const;

export function BrainPage() {
  const page = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [card, setCard] = useState<Card | null>(null);
  const { sky, nodes, running, botBoxes } = useBrain(canvas, keepCardFresh);
  const talk = useTalk({ onCard: show, onSent: sendPulse });
  const question = useQuestion({
    onCard: show,
    onAsk: talk.cancel,
    onFound: ids => sky.current?.showAnswers(ids),
  });
  const { cursor, ...pointer } = usePointer(canvas, sky, { onPress: press, onLook: look });

  useEffect(() => {
    if (document.activeElement === document.body) page.current?.focus({ preventScroll: true });
  }, [card]);

  function show(next: Card | null) {
    const id = next?.kind === 'star' ? next.id : next?.kind === 'talk' ? next.bot.id : '';
    sky.current?.pick(id);
    setCard(next);
  }
  function look(star: Star) {
    talk.cancel();
    show(starCard(star, running.includes(star.id)));
  }
  function press(star: Star | null) {
    if (star?.type === 'bot') return talk.talkTo(star);
    if (star) return look(star);
    talk.cancel();
    sky.current?.forgetAnswers();
    show(null);
  }
  function keepCardFresh() {
    const picked = sky.current?.picked;
    if (picked && !talk.isTalking()) setCard(starCard(picked, running.includes(picked.id)));
  }
  function sendPulse(botId: string) {
    const main = nodes.find(node => node.main);
    sky.current?.sendPulse(main?.id ?? botId, botId, 1400, '#ffffff');
  }
  function clear() {
    talk.cancel();
    question.hush();
    sky.current?.forgetAnswers();
    show(null);
  }

  return (
    <div
      ref={page}
      data-night=""
      tabIndex={-1}
      onKeyDown={event => event.key === 'Escape' && clear()}
      className="relative h-full brain-sky text-control leading-20 text-text select-none outline-none"
    >
      <canvas ref={canvas} style={{ cursor }} className="absolute inset-0 size-full" {...pointer} />
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {nodes
          .filter(node => node.type === 'bot')
          .map(bot => (
            <BotDot
              key={bot.id}
              bot={bot}
              isWorking={running.includes(bot.id)}
              isListening={card?.kind === 'talk' && card.stage === 'listening' && card.bot.id === bot.id}
              onBox={(id, box) => void (box ? botBoxes.set(id, box) : botBoxes.delete(id))}
            />
          ))}
      </div>
      <BrainHeading nodes={nodes} />
      {card && (
        <BrainCard card={card} onSend={talk.finish} onCancel={talk.cancel} onForgotten={() => show(null)} />
      )}
      <AskBar question={question} />
    </div>
  );
}

function BrainHeading({ nodes }: { nodes: BrainNode[] }) {
  const counts = COUNTED.map(([type, words]) => ({
    words,
    count: nodes.filter(node => node.type === type).length,
  }));
  return (
    <>
      <header className="pointer-events-none absolute top-28 left-32">
        <h1 className="m-0 mb-4 text-brain-title font-medium">Brain</h1>
        <p className="m-0 text-detail leading-20 text-text-soft">
          Everything your Bots know, and how it connects.
        </p>
        <div className="mt-8 flex gap-12 text-label leading-20 text-text-faint">
          {counts
            .filter(({ count }) => count)
            .map(({ words, count }) => (
              <span key={words}>{`${count} ${words}`}</span>
            ))}
        </div>
      </header>
      <div className="pointer-events-none absolute top-30 right-28 text-label leading-20 text-text-faint">
        Click a Bot and speak to give it a job
      </div>
    </>
  );
}
