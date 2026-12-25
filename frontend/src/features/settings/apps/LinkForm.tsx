import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/Button.tsx';
import { Input } from '@/components/Input.tsx';
import { cn } from '@/lib/cn.ts';
import { wordsOf } from '@/lib/saving.ts';
import { shake } from './moves.ts';

const LINK = /^https?:\/\/\S+\.\S+|^http:\/\/(localhost|127)/;
const FOCUS_AFTER_MS = 60;

interface LinkFormProps {
  link: string;
  onType: (link: string) => void;
  onConnect: (link: string) => Promise<void>;
  onConnected: () => void;
}

export function LinkForm({ link, onType, onConnect, onConnected }: LinkFormProps) {
  const [fault, setFault] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const helpId = useId();

  useEffect(() => {
    const timer = setTimeout(() => input.current?.focus(), FOCUS_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  function refuse(message: string) {
    setFault(message);
    shake(input.current);
  }

  async function connect() {
    const address = link.trim();
    if (!LINK.test(address)) return refuse('Enter a link that starts with https');
    setIsBusy(true);
    setFault('');
    try {
      await onConnect(address);
      onType('');
      onConnected();
    } catch (problem) {
      refuse(wordsOf(problem));
    }
    setIsBusy(false);
  }

  return (
    <>
      <div className="flex gap-8 pt-12">
        <Input
          ref={input}
          type="url"
          placeholder="https://mcp.example.com/mcp"
          aria-label="Link to the app"
          aria-invalid={fault ? true : undefined}
          aria-describedby={fault ? helpId : undefined}
          spellCheck={false}
          value={link}
          onChange={event => onType(event.target.value)}
          className={cn('flex-1', fault && 'shadow-field-bad!')}
        />
        <Button look="primary" disabled={isBusy} onClick={connect}>
          {isBusy ? 'Looking…' : 'Connect'}
        </Button>
      </div>
      <p id={helpId} className={cn('mt-8 text-pretty', fault ? 'text-problem' : 'text-dim')}>
        {fault || 'The app’s help pages call this its MCP link. Only add apps you trust.'}
      </p>
    </>
  );
}
