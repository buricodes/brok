import { useRef, type KeyboardEvent, type RefObject } from 'react';
import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import { isPreferred } from '@/lib/preferences.ts';
import { isMention } from '../composer.ts';
import type { Desk } from '../Desk.ts';
import type { Phase } from '../dictation/Dictation.ts';
import { Ghost } from '../dictation/Ghost.tsx';
import type { GhostText } from '../dictation/ghostWords.ts';
import { EMOJI_LIST, EmojiList, emojiId } from '../emoji/EmojiList.tsx';
import { MENTION_LIST, mentionId } from '../mentions/MentionList.tsx';
import { isMentioning } from '../mentions/mentions.ts';
import { useCancelKey } from '../dictation/useCancelKey.ts';

interface WordsFieldProps {
  desk: Desk;
  phase: Phase;
  ghost: GhostText;
  placeholder: string;
  ref: RefObject<HTMLTextAreaElement | null>;
}

const UNDER_THE_GHOST = 'system-no-scrollbar text-transparent placeholder:text-transparent';

const isSendKey = ({ key, shiftKey, metaKey, ctrlKey, nativeEvent }: KeyboardEvent) =>
  key === 'Enter' &&
  !shiftKey &&
  !nativeEvent.isComposing &&
  (!isPreferred('cmdEnter', false) || metaKey || ctrlKey);

const isNewLine = (event: KeyboardEvent) =>
  event.key === 'Enter' && !event.nativeEvent.isComposing && !isSendKey(event);

export function WordsField({ desk, phase, ghost, placeholder, ref }: WordsFieldProps) {
  const ghostBox = useRef<HTMLDivElement>(null);
  const { emoji, mentions } = desk;
  const { found, at } = useStore(emoji);
  const mentioned = useStore(mentions);
  const isDictating = phase === 'listening' || phase === 'polishing';
  useCancelKey(isDictating, desk.dictation.cancel);

  function pressInList(event: KeyboardEvent) {
    if (emoji.press(event) || mentions.press(event)) return true;
    const isAtStart = desk.field().selection.every(place => place === 0);
    return event.key === 'Backspace' && isAtStart && desk.things.removeLastMention();
  }

  function pressKey(event: KeyboardEvent) {
    if (!event.nativeEvent.isComposing && pressInList(event)) return event.preventDefault();
    if (isNewLine(event) && desk.field().continueList()) {
      event.preventDefault();
      return desk.typed();
    }
    if (!isSendKey(event)) return;
    event.preventDefault();
    if (desk.field().words.trim() || desk.things.shown.some(thing => !isMention(thing)))
      void desk.sending.send();
  }

  const mentionList = isMentioning(mentioned) && mentioned.found.length ? MENTION_LIST : undefined;
  const listId = found.length ? EMOJI_LIST : mentionList;
  const activeMention = mentioned.found.length ? mentionId(mentioned.at) : undefined;
  const activeId = found.length ? emojiId(at) : activeMention;

  return (
    <div className="relative flex min-w-0 flex-1">
      {found.length > 0 && <EmojiList found={found} at={at} onPick={each => emoji.pick(each)} />}
      <textarea
        ref={ref}
        id="input"
        rows={1}
        placeholder={placeholder}
        readOnly={isDictating}
        aria-autocomplete="list"
        aria-controls={listId}
        aria-activedescendant={activeId}
        onBlur={() => {
          emoji.close();
          mentions.leave();
        }}
        onInput={desk.typed}
        onKeyDown={pressKey}
        onPaste={event => desk.paste(event)}
        onScroll={({ currentTarget }) => {
          if (ghostBox.current) ghostBox.current.scrollTop = currentTarget.scrollTop;
        }}
        className={cn(
          'block field-sizing-content max-h-220 min-h-20 flex-1 resize-none border-0 bg-transparent p-4 text-control outline-none',
          phase !== 'idle' && UNDER_THE_GHOST,
          isDictating && 'caret-transparent',
          phase === 'landing' && 'caret-text',
        )}
      />
      <Ghost ref={ghostBox} phase={phase} ghost={ghost} field={ref} />
    </div>
  );
}
