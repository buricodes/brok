import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type SubmitEvent } from 'react';
import { cn } from '@/lib/cn.ts';
import { wait } from '@/lib/wait.ts';
import type { AnywhereDesk, CardFault } from '../AnywhereDesk.ts';
import { tellMac, type CardShown, type OfferedBot } from '../bridge.ts';
import { usePlace } from '../usePlace.ts';
import { BotPicker } from './BotPicker.tsx';
import { CardHead } from './CardHead.tsx';
import { enterCard, flyToBot, stopFlight } from './motion.ts';
import { SentThing } from './SentThing.tsx';

const LONGEST_FLIGHT_MS = 1000;
const LONGEST_WORDS = 2000;
const NOBODY: OfferedBot = { id: '', name: 'your Bot' };

interface SendCardProps {
  card: CardShown;
  fault: CardFault | null;
  desk: AnywhereDesk;
}

export function SendCard({ card: { offer, inNotch, at }, fault, desk }: SendCardProps) {
  const [botId, setBotId] = useState(offer.pick);
  const [words, setWords] = useState('');
  const [sentAfter, setSentAfter] = useState<number | null>(null);
  const { box, content } = usePlace<HTMLFormElement>(at);
  const input = useRef<HTMLInputElement>(null);
  const lastSend = useRef<number>(null);
  const failures = fault?.count ?? 0;
  const isGoing = sentAfter === failures;
  const bot = offer.bots.find(each => each.id === botId) ?? NOBODY;
  const question = `What should ${bot.name} do with it?`;

  useLayoutEffect(() => {
    const form = content.current;
    if (!form || !box.current) return;
    enterCard(form, !!inNotch);
    input.current?.focus({ preventScroll: true });
    if (!inNotch) return;
    Object.assign(box.current.style, { left: '10px', top: '0px' });
    tellMac('sendSize', { height: form.offsetHeight });
  }, [content, box, inNotch]);

  useEffect(() => desk.noteCardWords(isGoing || !!words.trim()), [desk, isGoing, words]);

  useEffect(() => {
    if (!failures || !content.current) return;
    stopFlight(content.current);
    input.current?.focus();
  }, [failures, content]);

  function choose(id: string) {
    setBotId(id);
    input.current?.focus({ preventScroll: true });
  }

  async function send(event: SubmitEvent) {
    event.preventDefault();
    if (lastSend.current === failures || !content.current) return;
    lastSend.current = failures;
    setSentAfter(failures);
    await Promise.race([flyToBot(content.current, botId), wait(LONGEST_FLIGHT_MS)]);
    if (desk.isCardOpen && content.current) tellMac('sendGo', { botId, words: words.trim() });
  }

  function onKey({ key }: KeyboardEvent) {
    if (key === 'Escape') desk.closeCard();
  }

  return (
    <div ref={box} className="anywhere">
      <form
        ref={content}
        role="dialog"
        aria-label="Send to a Bot"
        autoComplete="off"
        onSubmit={send}
        onKeyDown={onKey}
        className={cn('sendcard', inNotch && 'innotch', isGoing && 'going')}
      >
        <CardHead name={bot.name} onClose={desk.closeCard} />
        <BotPicker bots={offer.bots} botId={bot.id} onChoose={choose} onStep={setBotId} />
        <SentThing offer={offer} />
        <input
          ref={input}
          id="words"
          value={words}
          onChange={event => setWords(event.target.value)}
          maxLength={LONGEST_WORDS}
          spellCheck
          placeholder={question}
          aria-label={question}
        />
        <div className="sg">
          {offer.ask.map(idea => (
            <button
              key={idea}
              type="button"
              data-say=""
              onClick={() => {
                setWords(idea);
                input.current?.focus({ preventScroll: true });
              }}
            >
              {idea}
            </button>
          ))}
        </div>
        <div className="ft">
          <button className="go">{bot.paused ? 'Wake and send' : 'Send'}</button>
          <Status fault={isGoing ? null : fault} botId={botId} busyName={bot.busy ? bot.name : ''} />
        </div>
      </form>
    </div>
  );
}

function Status({ fault, botId, busyName }: { fault: CardFault | null; botId: string; busyName: string }) {
  const [readFor, setReadFor] = useState({ botId, count: 0 });
  if (fault && fault.count !== readFor.count) setReadFor({ botId, count: fault.count });
  const isFresh = fault && readFor.botId === botId;
  if (isFresh)
    return (
      <small role="status" className="bad">
        {fault.text}
      </small>
    );
  return (
    <small role="status">
      {busyName ? `${busyName} reads this when its current step ends` : 'or press Return'}
    </small>
  );
}
