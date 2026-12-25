import { useRef, useState, type FormEvent } from 'react';
import { cn } from '@/lib/cn.ts';
import { FIELD, FORM, SubmitButton } from '../SubmitButton.tsx';
import { useTasks } from '../TasksContext.ts';

export function TellBot({ taskId, botName }: { taskId: string; botName: string }) {
  const { attempt, tell } = useTasks().actions;
  const [text, setText] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const label = `Tell ${botName} something`;

  function send(event: FormEvent) {
    event.preventDefault();
    const words = text.trim();
    if (!words) return field.current?.focus();
    setText('');
    attempt(async () => {
      try {
        await tell(taskId, words);
      } catch (problem) {
        setText(words);
        throw problem;
      }
    });
  }

  return (
    <form onSubmit={send} className={cn(FORM, 'min-h-48 rounded-tell py-4 ps-14 pe-5')}>
      <input
        ref={field}
        data-tell
        value={text}
        onChange={event => setText(event.target.value)}
        placeholder={label}
        aria-label={label}
        autoComplete="off"
        className={cn(FIELD, 'basis-0 text-control')}
      />
      <SubmitButton size="small">Send</SubmitButton>
    </form>
  );
}
