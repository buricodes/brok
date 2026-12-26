import type { PagePart, WatchDraft } from '@shared/watches.ts';
import { PageButton } from '../PageButton.tsx';
import { boxOf, frameAround, withoutScheme } from './pagePicture.ts';

interface PartsProps {
  draft: WatchDraft;
  onPick: (path: string) => void;
}

const HINT = 'm-0 mt-8 text-note text-dim';

export function PageParts({ draft, onPick }: PartsProps) {
  if (draft.picture && draft.parts.some(part => part.w)) return <PagePicture draft={draft} onPick={onPick} />;
  if (draft.parts.length) return <PartList draft={draft} onPick={onPick} />;
  return <p className={HINT}>{whatIsThere(draft)}</p>;
}

function whatIsThere({ kind, where, count, text }: WatchDraft) {
  if (kind === 'email') return `${where ?? ''}. Only unread email counts.`;
  if (count === null) return text;
  return `${count} on the list now. ${kind === 'app' ? (where ?? '') : ''}`;
}

function PagePicture({ draft, onPick }: PartsProps) {
  const chosen = draft.parts.find(part => part.path === draft.part);
  return (
    <>
      <div className="relative overflow-hidden rounded-menu bg-white shadow-page-picture">
        <div className="h-30 truncate bg-address px-12 text-address-bar text-address-ink">
          {withoutScheme(draft.url ?? '')}
        </div>
        <div className="relative aspect-1120/700 overflow-hidden">
          <img
            alt="How the page looks now"
            src={`/brok/app/watch-picture?id=${encodeURIComponent(draft.id)}&v=${draft.picture}`}
            className="block size-full object-cover object-top"
          />
          {draft.parts.map((part, place) => (
            <PartButton key={place} part={part} isChosen={part === chosen} onPick={onPick} />
          ))}
          <span
            style={frameAround(chosen)}
            className="pointer-events-none absolute rounded-button shadow-part-frame transition-[left,top,width,height] duration-420 ease-glide after:absolute after:-inset-7 after:rounded-menu after:border-2 after:border-pink after:opacity-0 motion-safe:after:animate-ripple"
          />
        </div>
      </div>
      <p className={HINT}>
        {draft.part ? (
          <>
            {`Watching “${chosen?.text || draft.text}”. Not that? Click another part. `}
            <PageButton look="hint" onClick={() => onPick('')}>
              Watch all of it
            </PageButton>
          </>
        ) : (
          'Watching the whole page. Click a part to watch only that.'
        )}
      </p>
    </>
  );
}

interface PartButtonProps {
  part: PagePart;
  isChosen: boolean;
  onPick: (path: string) => void;
}

function PartButton({ part, isChosen, onPick }: PartButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={isChosen}
      aria-label={`Watch “${part.text}”`}
      onClick={() => onPick(part.path)}
      style={boxOf(part)}
      className="absolute rounded-small hover:bg-part-hover hover:shadow-part-hover"
    />
  );
}

function PartList({ draft, onPick }: PartsProps) {
  const choices = [...draft.parts, { path: '', text: 'All of the page' }];
  return (
    <div role="group" aria-label="What to watch" className="flex flex-col">
      {choices.map(({ path, text }, place) => (
        <button
          key={place}
          type="button"
          aria-pressed={path === draft.part}
          onClick={() => onPick(path)}
          className="flex min-h-40 items-center gap-10 border-b border-rule py-8 wrap-anywhere text-legend before:size-8 before:flex-none before:rounded-half before:shadow-part-off before:transition-[background-color,box-shadow] before:duration-150 before:ease-[ease] aria-pressed:font-strong aria-pressed:text-brightest aria-pressed:before:bg-pink aria-pressed:before:shadow-part-on"
        >
          {text}
        </button>
      ))}
    </div>
  );
}
