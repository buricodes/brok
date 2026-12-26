import { useState } from 'react';
import type { Emoji, MessageReaction, Reason } from '@shared/reactions.ts';
import { useChatTools } from '../../chatTools.ts';

export function useReaction(rowId: string, reaction?: MessageReaction) {
  const { react } = useChatTools();
  const [isChoosing, setChoosing] = useState(false);
  const [wasChoosing, setChosenBefore] = useState(false);
  const [isFresh, setFresh] = useState(false);

  function put(emoji: Emoji) {
    const next = reaction?.emoji === emoji ? null : emoji;
    setChoosing(false);
    setFresh(!!next);
    react(rowId, next && { emoji: next });
  }
  return {
    isChoosing,
    isFresh: isFresh && !!reaction,
    wasChoosing,
    choose() {
      setChoosing(true);
      setChosenBefore(true);
    },
    leave: () => setChoosing(false),
    put,
    explain: (reason: Reason) => reaction && react(rowId, { emoji: reaction.emoji, reason }),
  };
}
