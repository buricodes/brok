import { useEffect, useId, useRef } from 'react';
import { Button } from '@/components/Button.tsx';
import { Fold } from '@/components/Fold.tsx';
import { Input } from '@/components/Input.tsx';
import { TextBox } from '@/components/TextBox.tsx';
import type { NewServer } from './useNewServer.ts';

const EXAMPLE = 'claude mcp add github -- npx -y @modelcontextprotocol/server-github';
const FOCUS_AFTER_MS = 60;

export function AddServer({ newServer }: { newServer: NewServer }) {
  const { text, setText, needed, linkFrom, isBusy, add, cancel } = newServer;
  const wasBusy = useRef(false);
  const buttons = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isBusy && document.activeElement === document.body && wasBusy.current)
      buttons.current?.querySelector('button')?.focus({ preventScroll: true });
    wasBusy.current = isBusy;
  }, [isBusy]);
  return (
    <>
      <p className="text-pretty text-dim">
        Paste a link, a <code>claude mcp add</code> command, an npx, uvx or docker line, or JSON. Brok works
        out how to run it.
      </p>
      <div className="mt-12">
        <TextBox
          rows={3}
          aria-label="Link or command"
          placeholder={linkFrom ? `Paste the link from ${linkFrom}` : EXAMPLE}
          value={text}
          onChange={event => setText(event.target.value)}
        />
      </div>
      <Fold isOpen={!!needed}>
        <NeededKeys newServer={newServer} />
      </Fold>
      <div ref={buttons} className="mt-10 flex flex-wrap items-center gap-8">
        <Button look="primary" disabled={isBusy} onClick={add}>
          {isBusy ? 'Adding…' : 'Add'}
        </Button>
        {needed && (
          <Button look="quiet" onClick={cancel}>
            Cancel
          </Button>
        )}
      </div>
    </>
  );
}

function NeededKeys({ newServer: { needed, values, setValue, keyFrom } }: { newServer: NewServer }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    const timer = setTimeout(() => box.current?.querySelector('input')?.focus(), FOCUS_AFTER_MS);
    return () => clearTimeout(timer);
  }, [needed]);
  if (!needed) return null;
  const { server, names } = needed;
  return (
    <div ref={box} className="grid gap-6 pt-12">
      <span id={id}>
        {`${server} needs ${names.length === 1 ? 'a key' : 'these keys'}${keyFrom ? `. Get it at ${keyFrom}` : ''}`}
      </span>
      {names.map(name => (
        <Input
          key={name}
          type="password"
          aria-label={name}
          aria-describedby={id}
          placeholder={name}
          value={values[name] ?? ''}
          onChange={event => setValue(name, event.target.value)}
        />
      ))}
    </div>
  );
}
