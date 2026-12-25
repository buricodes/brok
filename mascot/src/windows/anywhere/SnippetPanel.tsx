import { useEffect, useRef, type SubmitEvent } from 'react';
import { cn } from '@/lib/cn.ts';
import { tellMac, type SnippetShown } from './bridge.ts';
import { usePlace } from './usePlace.ts';

interface SnippetPanelProps {
  snippet: SnippetShown;
  isLeaving: boolean;
  onLeave: () => void;
}

export function SnippetPanel({ snippet: { text, at }, isLeaving, onLeave }: SnippetPanelProps) {
  const { box, content } = usePlace<HTMLFormElement>(at);
  const name = useRef<HTMLInputElement>(null);
  useEffect(() => name.current?.focus(), []);

  function save(event: SubmitEvent) {
    event.preventDefault();
    const words = name.current?.value.trim();
    if (words) tellMac('saveSnippet', words);
    else name.current?.focus();
  }

  return (
    <div ref={box} className="anywhere">
      <form ref={content} autoComplete="off" onSubmit={save} className={cn('panel', isLeaving && 'leave')}>
        <h1>Save as a snippet</h1>
        <div className="text max-h-66">{text}</div>
        <label htmlFor="name">When I say this while dictating, write that</label>
        <input ref={name} id="name" maxLength={60} placeholder="my address" spellCheck={false} />
        <div className="acts">
          <button className="main">Save</button>
          <button type="button" onClick={onLeave}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
