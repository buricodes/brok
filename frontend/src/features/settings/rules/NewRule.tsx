import { useRef, useState, type SubmitEvent } from 'react';
import { Button } from '@/components/Button.tsx';
import { wait } from '@/lib/wait.ts';

const LONGEST = 400;
const FOCUS_MS = 60;

interface NewRuleProps {
  isAdding: boolean;
  onAdd: (text: string) => Promise<unknown>;
}

export function NewRule({ isAdding, onAdd }: NewRuleProps) {
  const [text, setText] = useState('');
  const field = useRef<HTMLInputElement>(null);

  async function add() {
    if (!text.trim()) return field.current?.focus();
    const isAdded = await onAdd(text.trim()).then(
      () => true,
      () => false,
    );
    if (isAdded) setText('');
    await wait(FOCUS_MS);
    field.current?.focus();
  }
  function submit(event: SubmitEvent) {
    event.preventDefault();
    void add();
  }

  return (
    <form
      onSubmit={submit}
      className="mt-20 flex min-h-48 items-center gap-10 rounded-write bg-raised ps-18 pe-8 transition-shadow duration-150 focus-within:shadow-write-focus"
    >
      <input
        ref={field}
        aria-label="Write a rule"
        maxLength={LONGEST}
        autoComplete="off"
        placeholder="Write a rule, for example: Sage may send me PDFs without asking"
        disabled={isAdding}
        value={text}
        onChange={event => setText(event.target.value)}
        className="h-46 min-w-0 flex-1 border-0 bg-transparent text-control text-ellipsis text-text outline-none placeholder:text-axis disabled:opacity-60"
      />
      <Button look="primary" disabled={isAdding} onClick={add}>
        {isAdding ? 'Reading it' : 'Add'}
      </Button>
    </form>
  );
}
