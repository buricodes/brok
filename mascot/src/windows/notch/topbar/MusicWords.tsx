import type { ReactNode } from 'react';
import { useStore } from '@/lib/Store.ts';
import { mac } from '../bridge.ts';
import { timeLeft } from './barItems.ts';
import { OpenSettings } from './BarWords.tsx';
import { topBar } from './TopBar.ts';
import type { Music } from './types.ts';

export function MusicWords() {
  const { music } = useStore(topBar).bar;
  if (!music)
    return (
      <>
        <b>Now playing</b>
        <span className="t">Nothing Brok can see</span>
      </>
    );
  switch (music.state) {
    case 'unread':
      return (
        <>
          <b>{music.app}</b>
          <span className="t">Asking your Mac for permission</span>
        </>
      );
    case 'denied':
      return (
        <>
          <b>Brok can’t control {music.app} yet</b>
          <OpenSettings what="automation">Open settings</OpenSettings>
        </>
      );
    case 'stopped':
      return (
        <>
          <b>{music.app}</b>
          <span className="t">Nothing is playing</span>
          <OpenSettings what="music">Open</OpenSettings>
        </>
      );
    default:
      return <Song music={music} />;
  }
}

function Song({ music }: { music: Music }) {
  const { time } = useStore(topBar);
  const { art, artist, title, state } = music;
  const isPlaying = state === 'playing';
  return (
    <>
      {art ? <img className="art" alt="" src={art} /> : <span className="art" />}
      <b title={artist}>{title}</b>
      <span className="grp">
        <SongButton does="back" label="Previous song">
          <path d="M12 4v8L6 8zM4.2 4v8" fill="currentColor" />
        </SongButton>
        <SongButton does="toggle" label={isPlaying ? 'Pause' : 'Play'}>
          {isPlaying ? (
            <path d="M5.4 3.8v8.4M10.6 3.8v8.4" strokeWidth="2.6" />
          ) : (
            <path d="M5 3.4v9.2L12.4 8z" fill="currentColor" />
          )}
        </SongButton>
        <SongButton does="next" label="Next song">
          <path d="M4 4v8l6-4zM11.8 4v8" fill="currentColor" />
        </SongButton>
      </span>
      <span className="t min-w-32 text-right">{timeLeft(music, time)}</span>
    </>
  );
}

interface SongButtonProps {
  does: string;
  label: string;
  children: ReactNode;
}
const SongButton = ({ does, label, children }: SongButtonProps) => (
  <button className="ib" type="button" aria-label={label} onClick={() => mac().topBar('music', does)}>
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  </button>
);
