import { BotFace, type PicturedBot } from '@/components/BotFace.tsx';
import { PinkButton } from './Filters.tsx';
import type { LibraryView } from './useLibraryView.ts';

export function EmptyLibrary({ bot }: { bot?: PicturedBot }) {
  return (
    <div className="mx-auto mt-72 flex max-w-empty flex-col items-center gap-4 text-center">
      {bot && <BotFace bot={bot} mainBot={bot.id} size={72} />}
      <b className="mt-14 font-semibold">Nothing here yet</b>
      <p className="m-0 text-pretty text-dim">
        Pictures, documents, tables and pages your Bots make for you will be kept here.
      </p>
    </div>
  );
}

interface NothingFoundProps {
  view: LibraryView;
  onShowEverything: () => void;
}

export function NothingFound({ view, onShowEverything }: NothingFoundProps) {
  return (
    <p className="m-0 py-26 wrap-anywhere">
      {`${reasonFor(view)} `}
      <PinkButton onClick={onShowEverything}>Show everything</PinkButton>
    </p>
  );
}

function reasonFor({ words, kind }: LibraryView) {
  if (words) return `Nothing here matches “${words}”.`;
  if (kind === 'pinned') return 'Nothing is pinned. Point at something and press the pin.';
  return 'Nothing of this kind yet.';
}
