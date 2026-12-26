import type { SentThing } from '@shared/sent.ts';
import { safeAddress } from '@/lib/safeAddress.ts';
import { OwnBubble } from './Bubble.tsx';

export const Sent = ({ sent }: { sent: SentThing }) => (
  <>
    <Thing sent={sent} />
    <Source from={sent.from} note={sent.note} />
    {sent.words && <OwnBubble>{sent.words}</OwnBubble>}
  </>
);

function Thing({ sent }: { sent: SentThing }) {
  if (sent.kind === 'text')
    return (
      <blockquote className="m-0 max-w-sent text-end font-sent text-sent whitespace-pre-line text-pretty text-sent-words wrap-anywhere">
        {`“${sent.text}”`}
      </blockquote>
    );
  if (sent.kind !== 'link') return null;
  return (
    <a
      href={safeAddress(sent.link) || undefined}
      target="_blank"
      rel="noreferrer"
      className="max-w-sent text-end text-body leading-21 font-semibold text-text underline-offset-3 wrap-anywhere"
    >
      {sent.name}
    </a>
  );
}

const ONE_LINE = 'min-w-0 truncate text-inherit no-underline';

function Source({ from, note }: Pick<SentThing, 'from' | 'note'>) {
  const place = note || from.title || from.app;
  if (!place) return null;
  return (
    <div className="mt-6 mb-8 flex max-w-sent items-center justify-end gap-7 text-small text-sent-from">
      {from.app && (
        <img
          key={from.app}
          src={`/brok/day/icon?k=${encodeURIComponent(from.app)}`}
          alt={from.app}
          title={from.app}
          onError={event => (event.currentTarget.hidden = true)}
          className="size-16 flex-none object-contain [&[hidden]]:hidden"
        />
      )}
      {from.url ? (
        <a
          href={safeAddress(from.url) || undefined}
          target="_blank"
          rel="noreferrer"
          className={`${ONE_LINE} hover:text-brightest hover:underline`}
        >
          {place}
        </a>
      ) : (
        <span className={ONE_LINE}>{place}</span>
      )}
    </div>
  );
}
