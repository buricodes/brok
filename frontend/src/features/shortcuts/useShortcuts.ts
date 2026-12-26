import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { isPreferred } from '@/lib/preferences.ts';
import {
  capsOf,
  findShortcuts,
  heldKeys,
  isModifier,
  shortcutIn,
  shortcutParts,
  type Shortcut,
} from './shortcuts.ts';

const SHOWN_MS = 1400;
const NOTHING_HELD: string[] = [];

export type Standing = 'plain' | 'lit' | 'faded';

function standingOf(shortcut: Shortcut, pressed: string, held: string[]): Standing {
  if (pressed) return shortcut.keys === pressed ? 'lit' : 'faded';
  if (!held.length) return 'plain';
  const caps = capsOf(shortcut);
  return held.every(key => caps.includes(key)) ? 'lit' : 'faded';
}

interface Attention {
  pressed: string;
  held: string[];
  pointed: Shortcut | null;
}

function capsInUse({ pressed, held, pointed }: Attention) {
  if (pressed) return pressed.split(' ');
  if (held.length || !pointed) return held;
  return capsOf(pointed);
}

function useKeyboard(onKeyDown: (event: KeyboardEvent) => void, onHeld: (held: string[]) => void) {
  const press = useEffectEvent(onKeyDown);
  const holds = useEffectEvent(onHeld);
  useEffect(() => {
    const down = (event: KeyboardEvent) => press(event);
    const up = (event: KeyboardEvent) => holds(heldKeys(event));
    const leave = () => holds(NOTHING_HELD);
    addEventListener('keydown', down, true);
    addEventListener('keyup', up, true);
    addEventListener('blur', leave);
    return () => {
      removeEventListener('keydown', down, true);
      removeEventListener('keyup', up, true);
      removeEventListener('blur', leave);
    };
  }, []);
}

export function useShortcuts(onClose: (givesFocusBack?: boolean) => void) {
  const [parts] = useState(() => shortcutParts({ sendsWithCommand: isPreferred('cmdEnter', false) }));
  const [typed, setTyped] = useState('');
  const [held, setHeld] = useState(NOTHING_HELD);
  const [pressed, setPressed] = useState('');
  const [pointed, setPointed] = useState<Shortcut | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const known = useMemo(() => parts.flatMap(({ shortcuts }) => shortcuts.map(({ keys }) => keys)), [parts]);
  const keysFor = (wanted: string) =>
    parts.flatMap(({ shortcuts }) => shortcuts).find(({ does }) => does === wanted)?.keys;
  useEffect(() => () => clearTimeout(timer.current), []);

  const found = findShortcuts(parts, typed);

  function press(event: KeyboardEvent) {
    if (event.isComposing) return;
    const holding = heldKeys(event);
    setHeld(holding);
    if (isModifier(event)) return setPointed(null);
    const keys = shortcutIn(event, known);
    if (!keys || (!holding.length && keys !== 'esc')) return;
    if (!found.length && keys === keysFor('Find anything')) return onClose(false);
    event.preventDefault();
    event.stopPropagation();
    if (keys === 'esc' || keys === keysFor('Shortcuts')) return onClose();
    setTyped('');
    setPointed(null);
    setPressed(keys);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setPressed(''), SHOWN_MS);
  }
  useKeyboard(press, setHeld);

  return {
    ...{ typed, type: setTyped, caps: capsInUse({ pressed, held, pointed }), point: setPointed, pointed },
    found,
    isTappedTwice: !pressed && !held.length && pointed?.how === 'twice',
    standingOf: (shortcut: Shortcut) => standingOf(shortcut, pressed, held),
  };
}
