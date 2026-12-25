import type { CSSProperties, ReactNode } from 'react';
import { useStore } from '@/lib/Store.ts';
import { mac } from '../bridge.ts';
import { minutesUntil } from '../parts/times.ts';
import { useNotch } from '../state/useNotch.ts';
import { kindOf, otherWords, plainWords, signalWords } from './barItems.ts';
import { MusicWords } from './MusicWords.tsx';
import { percentOf, powerWords } from './power.ts';
import { topBar } from './TopBar.ts';
import type { BarItem, Sound } from './types.ts';

interface OpenSettingsProps {
  what: string;
  children: ReactNode;
}
export const OpenSettings = ({ what, children }: OpenSettingsProps) => (
  <button className="sb" type="button" onClick={() => mac().topBar('open', what)}>
    {children}
  </button>
);

export function BarWords({ about }: { about: string }) {
  const { bar } = useStore(topBar);
  const item = topBar.findItem(about);
  if (!item) return null;
  switch (kindOf(item)) {
    case 'battery':
      return <BatteryWords item={item} />;
    case 'wifi':
      return (
        <>
          <b>{plainWords(item.description).split(',')[0]}</b>
          <span className="t">{signalWords(item.description)}</span>
          <OpenSettings what="wifi">Wi-Fi settings</OpenSettings>
        </>
      );
    case 'clock':
      return <ClockWords />;
    case 'now-playing':
      return <MusicWords />;
    case 'sound':
      return bar.sound ? <SoundWords sound={bar.sound} /> : <b>Sound</b>;
    case 'controlcenter':
      return bar.sound ? <SoundWords sound={bar.sound} /> : <OtherWords item={item} />;
    default:
      return <OtherWords item={item} />;
  }
}

function OtherWords({ item }: { item: BarItem }) {
  const { name, more } = otherWords(item);
  return (
    <>
      <b>{name || 'Menu bar item'}</b>
      {more && <span className="t">{more}</span>}
    </>
  );
}

function BatteryWords({ item }: { item: BarItem }) {
  const { power } = useStore(topBar);
  return (
    <>
      <b>{power ? `${percentOf(power)}%` : plainWords(item.value)}</b>
      {power && <span className="t">{powerWords(power)}</span>}
      <OpenSettings what="battery">Battery settings</OpenSettings>
    </>
  );
}

function ClockWords() {
  const { news } = useNotch();
  const { time } = useStore(topBar);
  const soon = news.day?.soon;
  const today = new Date(time).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const isSoon = soon && soon.start > time;
  return (
    <>
      <b>{isSoon ? soon.title : today}</b>
      {isSoon && <span className="t">in {minutesUntil(soon.start, time)} min</span>}
      <OpenSettings what="clock">Open calendar</OpenSettings>
    </>
  );
}

function SoundWords({ sound: { name, level, muted } }: { sound: Sound }) {
  if (level === null)
    return (
      <>
        <b>{name}</b>
        <span className="t">Change the volume on the device itself</span>
      </>
    );
  const shown = muted ? 0 : level;
  return (
    <>
      <input
        type="range"
        min="0"
        max="100"
        aria-label="Volume"
        value={shown}
        style={{ '--v': `${shown}%` } as CSSProperties}
        onPointerDown={() => (topBar.isHeld = true)}
        onChange={event => topBar.setLevel(Number(event.target.value))}
      />
      <span className="t min-w-22 text-right">{shown}</span>
      <span className="more max-w-170 truncate">{name}</span>
    </>
  );
}
