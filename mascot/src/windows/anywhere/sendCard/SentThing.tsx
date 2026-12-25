import { useState } from 'react';
import { HOME } from '@/lib/home.ts';
import type { Offer } from '../bridge.ts';

const iconOf = (name: string) => `${HOME}/brok/day/icon?k=${encodeURIComponent(name)}`;

export function SentThing({ offer }: { offer: Offer }) {
  if (offer.kind === 'text')
    return (
      <div className="it">
        <p className="ex">“{offer.text}”</p>
        <Source {...offer.from} />
      </div>
    );
  return (
    <div className="it">
      <Preview offer={offer} />
      <div>
        <b>{offer.name}</b>
        <Source {...offer.from} />
      </div>
    </div>
  );
}

function Preview({ offer: { pictures, kind, from } }: { offer: Offer }) {
  const shown = pictures.map(picture => <Picture key={picture} from={picture} className="ph" />);
  if (shown.length > 1) return <span className="st">{shown}</span>;
  if (shown.length) return shown;
  if (kind === 'link')
    return (
      <span className="plain">
        <Picture from={iconOf(from.what ?? '')} />
      </span>
    );
  return (
    <span className="plain" aria-hidden="true">
      <svg
        width="22"
        height="26"
        viewBox="0 0 22 26"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      >
        <path d="M3 2h10l6 6v16H3z M13 2v6h6" />
      </svg>
    </span>
  );
}

function Source({ app, what }: Offer['from']) {
  if (!app && !what) return null;
  return (
    <small>
      {app && <Picture from={iconOf(app)} name={app} />}
      <span>{what || app}</span>
    </small>
  );
}

function Picture({ from, name = '', className }: { from: string; name?: string; className?: string }) {
  const [isMissing, setIsMissing] = useState(false);
  if (isMissing) return null;
  return <img src={from} alt={name} className={className} onError={() => setIsMissing(true)} />;
}
