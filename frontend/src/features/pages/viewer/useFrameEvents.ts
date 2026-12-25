import { useEffect, useEffectEvent, useRef } from 'react';
import { pageLinkSchema, type Page } from '@shared/pages.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import type { FrameMessage } from './frameMessages.ts';
import type { Comments } from './useComments.ts';
import type { Question } from './ViewerFooter.tsx';

const SAVE_PAUSE_MS = 250;
const LONGEST_ADDRESS = 300;

interface FrameEvents {
  page: Page;
  botName: string;
  comments: Comments;
  question: Question | null;
  ask: (question: Question) => void;
  readAgain: () => void;
  onSaid: (words: string) => void;
}

export function useFrameEvents({ page, botName, comments, question, ask, readAgain, onSaid }: FrameEvents) {
  const top = useRef(0);
  const saves = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const lastError = useRef('');
  const { isOn, picked, drop, turn, pick } = comments;

  const leaveComments = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === 'Escape' && isOn && !event.defaultPrevented) turn(false);
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => leaveComments(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);

  function saveSoon(key: string, value: unknown) {
    clearTimeout(saves.current.get(key));
    const save = () =>
      callBrok('page-save', { id: page.id, key, value }, doneSchema).catch(problem =>
        onSaid(wordsOf(problem)),
      );
    saves.current.set(key, setTimeout(save, SAVE_PAUSE_MS));
  }

  function report(text: string) {
    if (text === lastError.current) return;
    lastError.current = text;
    callBrok('page-error', { id: page.id, text }, doneSchema).catch(() => undefined);
  }

  function askBot(words: string) {
    if (!words || question) return;
    ask({
      title: `Ask ${botName} to do this?`,
      text: words,
      yes: `Ask ${botName}`,
      run: async () => {
        const text = `${words}\n\n(Page ${page.id}: from a button on it)`;
        await callBrok('send', { agentId: page.agentId, text }, doneSchema);
        onSaid(`${botName} is on it`);
      },
    });
  }

  async function openLink(url: string) {
    if (question) return;
    try {
      const { known, host } = await callBrok('page-link', { id: page.id, url }, pageLinkSchema);
      const open = () => window.open(url, '_blank', 'noopener');
      if (known) open();
      else ask({ title: `Open ${host}?`, text: url.slice(0, LONGEST_ADDRESS), yes: 'Open it', run: open });
    } catch (problem) {
      onSaid(wordsOf(problem));
    }
  }

  function hear(message: FrameMessage) {
    switch (message.type) {
      case 'scroll':
        top.current = message.y;
        if (picked) drop();
        return;
      case 'refresh':
        return readAgain();
      case 'save':
        return saveSoon(message.key, message.value);
      case 'error':
        return report(message.text);
      case 'esc':
        return isOn && turn(false);
      case 'pick':
        return pick(message);
      case 'ask':
        return askBot(message.text.trim());
      case 'link':
        return openLink(message.url);
    }
  }

  return { hear, top };
}
