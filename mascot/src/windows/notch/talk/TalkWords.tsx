import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn.ts';
import { nth } from '../parts/order.ts';
import type { NotchState } from '../state/types.ts';
import { useNotch } from '../state/useNotch.ts';
import { pictureAddress, picturesIn } from './pictures.ts';
import { plainText } from './words.ts';

const STAGGER_MS = 22;
const LONGEST_STAGGER_MS = 400;
const ROOM_UNDER = 28;

type Mode = 'done' | 'hear' | 'note' | 'say' | 'tidy' | 'wait';

function modeOf({ phase, spoken, heard, isFinished }: NotchState): Mode {
  if (phase === 'speaking' && spoken.words.length) return 'say';
  if (heard?.words.length) {
    if (phase === 'listening') return 'hear';
    return isFinished ? 'done' : 'tidy';
  }
  return phase === 'thinking' && !isFinished ? 'wait' : 'note';
}

export function TalkWords() {
  const state = useNotch();
  const box = useRef<HTMLDivElement>(null);
  const mode = modeOf(state);
  const { spoken, heard, status } = state;
  const isSpeaking = mode === 'say';

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const words = element.querySelectorAll<HTMLElement>('.w');
    const reached = isSpeaking ? words[Math.max(0, spoken.at)] : words[words.length - 1];
    if (!reached) return element.classList.remove('over');
    const top =
      reached.offsetTop - element.clientHeight + reached.offsetHeight + (isSpeaking ? ROOM_UNDER : 0);
    element.scrollTop = top;
    const isLong = element.scrollHeight > element.clientHeight + 2;
    element.classList.toggle('over', top > 2 && isLong);
  });

  return (
    <div ref={box} className="words in" data-mode={mode} style={nth(0)}>
      {isSpeaking && <SpokenWords key={spoken.turn} spoken={spoken} />}
      {(mode === 'wait' || mode === 'note') && status}
      {heard && !isSpeaking && <HeardWords heard={heard} />}
    </div>
  );
}

function SpokenWords({ spoken: { words, at } }: { spoken: NotchState['spoken'] }) {
  const { news, isDictating } = useNotch();
  const pictures = useMemo(
    () => picturesIn(words, isDictating ? [] : (news.talk?.found ?? [])),
    [words, news.talk?.found, isDictating],
  );
  return words.map((word, place) => (
    <span key={place}>
      <WordPicture picture={place <= at ? pictures.get(place) : undefined} />
      <span
        className={cn('w new', place > at && 'ahead', place === at && 'at')}
        style={{ animationDelay: `${Math.min(place * STAGGER_MS, LONGEST_STAGGER_MS)}ms` }}
      >
        {word}
      </span>{' '}
    </span>
  ));
}

function WordPicture({ picture }: { picture: string | undefined }) {
  const [isMissing, setIsMissing] = useState(false);
  if (!picture || isMissing) return null;
  return (
    <img className="word-picture" alt="" src={pictureAddress(picture)} onError={() => setIsMissing(true)} />
  );
}

function HeardWords({ heard: { words, softFrom, kept } }: { heard: NonNullable<NotchState['heard']> }) {
  return words.map((word, place) => {
    const isChanged = kept && !kept.has(plainText(word));
    return (
      <span key={isChanged ? `${place} ${word}` : place}>
        <span className={cn('w new', place >= softFrom && 'soft')}>{word}</span>{' '}
      </span>
    );
  });
}
