import { useRef, type KeyboardEvent, type RefObject } from 'react';
import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import { isPreferred } from '@/lib/preferences.ts';
import type { Desk } from '../Desk.ts';
import type { Phase } from '../dictation/Dictation.ts';
import { Ghost } from '../dictation/Ghost.tsx';
import type { GhostText } from '../dictation/ghostWords.ts';
import { EMOJI_LIST, EmojiList, emojiId } from '../emoji/EmojiList.tsx';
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

export function WordsField({ desk, phase, ghost, placeholder, ref }: WordsFieldProps) {
  const ghostBox = useRef<HTMLDivElement>(null);
  const { emoji } = desk;
  const { found, at } = useStore(emoji);
  const isDictating = phase === 'listening' || phase === 'polishing';
  useCancelKey(isDictating, desk.dictation.cancel);

  function pressKey(event: KeyboardEvent) {
    if (!event.nativeEvent.isComposing && emoji.press(event)) return event.preventDefault();
    if (!isSendKey(event)) return;
    event.preventDefault();
    if (desk.field().words.trim() || desk.things.shown.length) void desk.sending.send();
  }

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
        aria-controls={found.length ? EMOJI_LIST : undefined}
        aria-activedescendant={found.length ? emojiId(at) : undefined}
        onBlur={emoji.close}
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
