import type { CSSProperties } from 'react';
import { BrokFace } from '../parts/BrokFace.tsx';
import { NotchFace } from '../parts/NotchFace.tsx';
import { useNotch } from '../state/useNotch.ts';
import { jobsIn } from './jobs.ts';
import { TalkSign } from './TalkSign.tsx';
import { TalkWords } from './TalkWords.tsx';

const LABELS = { listening: 'Listening', thinking: 'Thinking', speaking: 'Brok', idle: 'Brok' };
const MOODS = { listening: 'listening', thinking: 'thinking', speaking: 'talking', idle: 'idle' } as const;
const WAVE = [0.35, 0.6, 0.9, 0.5, 1, 0.7, 0.45, 0.8, 0.55, 0.95, 0.4, 0.75];
const half = (place: number) => ({ '--d': WAVE.length - place, '--h': WAVE[place] }) as CSSProperties;

export function Talking() {
  const state = useNotch();
  return (
    <div className="talk-small">
      <div className="ears">
        <span className="ear text-pink">
          <BrokFace size={20} mood={MOODS[state.phase]} className="talking" />
          {LABELS[state.phase]}
        </span>
        <TalkSign state={state} />
      </div>
      <div className="talk-body">
        <TalkWords />
        <Jobs />
      </div>
    </div>
  );
}

function Jobs() {
  const { news } = useNotch();
  const jobs = jobsIn(news);
  if (!jobs.length && !news.mac) return null;
  return (
    <ul className="talk-jobs" aria-label="Working on it meanwhile">
      {news.mac && (
        <li>
          <BrokFace size={18} mood="working" className="bob" />
          <span>
            <b>On your Mac</b>
            <small key={news.mac.doing}>{news.mac.doing}</small>
          </span>
        </li>
      )}
      {jobs.map(({ id, bot, title, step }) => (
        <li key={id}>
          <NotchFace bot={bot} size={18} mood="working" className="bob" />
          <span>
            <b>{title}</b>
            <small key={step}>{step}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Swapped({ text }: { text: string }) {
  const bars = WAVE.map((_, place) => place);
  return (
    <div className="swapped" role="status">
      <div className="ears">
        <Wave places={bars} />
        <Wave places={bars.toReversed()} />
      </div>
      <p>
        <BrokFace size={20} className="turning" />
        <b>{text}</b>
      </p>
    </div>
  );
}
const Wave = ({ places }: { places: number[] }) => (
  <span className="swapped-wave" aria-hidden="true">
    {places.map(place => (
      <i key={place} style={half(place)} />
    ))}
  </span>
);
