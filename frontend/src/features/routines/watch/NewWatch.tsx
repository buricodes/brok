import { useRef, useState, type SubmitEvent } from 'react';
import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { useStore } from '@/lib/Store.ts';
import { desk } from '../Desk.ts';
import { PageButton } from '@/components/PageButton.tsx';
import { usePageTools } from '../tools.ts';
import { makeDraftActions } from './draftActions.ts';
import { LooksBase } from './LooksLine.tsx';
import { WatchSetup } from './WatchSetup.tsx';
import { isLink } from './watchWords.ts';

const FAULT = 'watch-link-fault';
const SHAKE = ['none', 'translateX(-6px)', 'translateX(5px)', 'none'].map(transform => ({ transform }));
const EXAMPLES: [title: string, words: string][] = [
  ['A price', 'Watch a price for me. Ask me first which page.'],
  [
    'Something in an app',
    'Watch one of my apps for me and tell me about anything new. Ask me first which app and what matters.',
  ],
  ['An email from someone', 'Tell me when an email arrives from a certain person. Ask me first who.'],
  [
    'News on a page',
    'Watch a web page for news and tell me when something is added. Ask me first which page.',
  ],
];

interface NewWatchProps {
  agentId: string;
  onReload: () => Promise<unknown>;
}

export function NewWatch({ agentId, onReload }: NewWatchProps) {
  const tools = usePageTools();
  const { draft, fault, isLooking } = useStore(desk);
  const [typed, setTyped] = useState('');
  const [hasLooked, setHasLooked] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const actions = makeDraftActions(tools, onReload);
  const who = agentId || tools.mainBot;

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    const text = typed.trim();
    if (!text || isLooking) return field.current?.focus();
    if (!isLink(text)) {
      setTyped('');
      desk.change({ fault: '' });
      return tools.onSay(`Keep an eye on this for me: ${text}`, who);
    }
    setHasLooked(true);
    if (await actions.lookAt(text, who)) setTyped('');
    else if (!prefersLessMotion()) form.current?.animate(SHAKE, { duration: 280, easing: 'ease-out' });
  }

  return (
    <>
      <form
        ref={form}
        onSubmit={event => void submit(event)}
        className={cn(
          'mt-4 flex h-48 items-center gap-10 rounded-write bg-raised ps-18 pe-8 transition-shadow duration-150 ease-[ease]',
          fault ? 'shadow-write-wrong' : 'focus-within:shadow-write-focus',
        )}
      >
        <input
          ref={field}
          aria-label="What should a Bot watch?"
          aria-invalid={!!fault || undefined}
          aria-describedby={fault ? FAULT : undefined}
          placeholder="Paste a link, or say what to keep an eye on"
          autoComplete="off"
          spellCheck={false}
          value={typed}
          onChange={event => setTyped(event.target.value)}
          className="h-44 min-w-0 flex-1 border-0 bg-transparent text-control text-text outline-none placeholder:text-axis"
        />
        <PageButton look="main" type="submit" disabled={isLooking}>
          Watch it
        </PageButton>
      </form>
      {fault && (
        <p id={FAULT} role="alert" className="m-0 mt-8 ms-18 text-note text-amber">
          {fault}
        </p>
      )}
      {isLooking && <Looking />}
      {!isLooking && draft && (
        <WatchSetup key={draft.id} draft={draft} actions={actions} isJustFound={hasLooked} />
      )}
      {!isLooking && !draft && (
        <div className="mt-6 ms-6 flex flex-wrap gap-x-4">
          {EXAMPLES.map(([title, words]) => (
            <PageButton key={title} look="link" onClick={() => tools.onSay(words, who)}>
              {title}
            </PageButton>
          ))}
        </div>
      )}
    </>
  );
}

function Looking() {
  const { botOf, mainBot } = usePageTools();
  return (
    <div role="status" className="mt-16 flex items-center gap-14 text-dim">
      <Face bot={botOf(mainBot)} mainBot={mainBot} size={34} className="animate-glance" />
      <span>Having a look at the page</span>
      <LooksBase isLooking isShort />
    </div>
  );
}
