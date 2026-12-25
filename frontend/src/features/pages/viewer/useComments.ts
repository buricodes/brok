import { useState } from 'react';
import type { Page } from '@shared/pages.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import type { MessageToFrame, Picked } from './frameMessages.ts';

export interface Comment extends Picked {
  key: number;
  words: string;
}
export interface PickedPart extends Picked {
  key: number;
}

export function messageOf(page: Page, comments: Comment[]) {
  const lines = comments.map(
    ({ text, words }, place) => `${place + 1}. ${text ? `“${text}”: ` : ''}${words}`,
  );
  const places = comments.map(({ path }, place) => `${place + 1} is ${path}`);
  return `On the page “${page.title}”:\n${lines.join('\n')}\n\n(Page ${page.id}: ${places.join('; ')})`;
}

interface CommentEvents {
  botName: string;
  post: (message: MessageToFrame) => void;
  onSaid: (words: string) => void;
}

export function useComments(page: Page, { botName, post, onSaid }: CommentEvents) {
  const [isOn, setIsOn] = useState(false);
  const [picked, setPicked] = useState<PickedPart | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [count, setCount] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const [isSent, setIsSent] = useState(false);

  const [version, setVersion] = useState(page.v);
  if (version !== page.v) {
    setVersion(page.v);
    setIsSent(false);
    setComments([]);
    setPicked(null);
  }

  function turn(on: boolean) {
    setIsOn(on);
    setPicked(null);
    post({ type: 'mode', on });
  }

  function pick(part: Picked) {
    if (!isOn) return;
    setCount(count + 1);
    setPicked({ ...part, key: count });
  }

  function add(words: string) {
    if (!picked) return;
    setComments([...comments, { ...picked, words }]);
    setPicked(null);
    post({ type: 'pin', no: comments.length + 1 });
  }

  function remove(key: number) {
    const numbers = comments.map((_, place) => place + 1);
    post({ type: 'pins', keep: numbers.filter(number => comments[number - 1]?.key !== key) });
    setComments(comments.filter(comment => comment.key !== key));
  }

  async function send() {
    if (isSending) return;
    setIsSending(true);
    try {
      await callBrok('send', { agentId: page.agentId, text: messageOf(page, comments) }, doneSchema);
      setComments([]);
      setIsSent(true);
      post({ type: 'pins', keep: [] });
      turn(false);
      onSaid(`${botName} has your ${comments.length > 1 ? 'comments' : 'comment'}`);
    } catch (problem) {
      onSaid(wordsOf(problem));
    }
    setIsSending(false);
  }

  return {
    isOn,
    picked,
    comments,
    isSending,
    isSent,
    turn,
    pick,
    add,
    remove,
    send,
    drop: () => setPicked(null),
    settle: () => setIsSent(false),
  };
}
export type Comments = ReturnType<typeof useComments>;
