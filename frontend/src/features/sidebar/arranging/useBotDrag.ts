import { useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import type { BotPlace } from '@shared/arrangement.ts';
import { useEscape } from '@/lib/useEscape.ts';

const STARTS_AFTER = 6;
const NOWHERE = { botId: '', zone: '' };

interface Start {
  botId: string;
  x: number;
  y: number;
}

export const TOP = 'top';
export const LIST = 'list';

const zoneAt = (x: number, y: number) =>
  document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-zone]')?.dataset.zone ?? '';

const zoneOf = (botId: string) =>
  [...document.querySelectorAll<HTMLElement>('[data-agent]')]
    .find(({ dataset }) => dataset.agent === botId)
    ?.closest<HTMLElement>('[data-zone]')?.dataset.zone;

function placeAt(x: number, y: number, botId: string): BotPlace | null {
  const zone = zoneAt(x, y);
  if (!zone || (zone !== TOP && zone === zoneOf(botId))) return null;
  if (zone === LIST) return { kind: 'list' };
  if (zone !== TOP) return { kind: 'group', groupId: zone };
  const before = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-agent]')?.dataset.agent;
  return before === botId ? null : { kind: 'top', before };
}

export function useBotDrag(onDrop: (botId: string, place: BotPlace) => void) {
  const [held, setHeld] = useState(NOWHERE);
  const start = useRef<Start | null>(null);
  const wasDragged = useRef(false);
  const flyer = useRef<HTMLDivElement>(null);
  useEscape(!!held.botId, letGo);

  function letGo() {
    start.current = null;
    setHeld(NOWHERE);
  }
  function fly(x: number, y: number) {
    if (flyer.current) flyer.current.style.translate = `${x}px ${y}px`;
  }
  function onPointerDown(event: PointerEvent) {
    const row = (event.target as Element).closest<HTMLElement>('[data-agent]');
    wasDragged.current = false;
    if (event.button || event.pointerType === 'touch' || !row?.dataset.agent) return;
    row.setPointerCapture(event.pointerId);
    start.current = { botId: row.dataset.agent, x: event.clientX, y: event.clientY };
  }
  function onPointerMove({ clientX: x, clientY: y }: PointerEvent) {
    const from = start.current;
    if (!from) return;
    if (!held.botId && Math.hypot(x - from.x, y - from.y) < STARTS_AFTER) return;
    wasDragged.current = true;
    fly(x, y);
    const zone = zoneAt(x, y);
    if (held.botId !== from.botId || held.zone !== zone) setHeld({ botId: from.botId, zone });
  }
  function onPointerUp({ clientX, clientY }: PointerEvent) {
    const place = held.botId ? placeAt(clientX, clientY, held.botId) : null;
    letGo();
    if (place) onDrop(held.botId, place);
  }
  function onClickCapture(event: MouseEvent) {
    if (!wasDragged.current) return;
    wasDragged.current = false;
    event.stopPropagation();
  }
  return {
    ...held,
    flyer,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: letGo, onClickCapture },
  };
}
