import type { Wish } from '@shared/checks.ts';
import { cn } from '@/lib/cn.ts';
import { fileAddress } from '@/lib/fileAddress.ts';
import { useChatTools } from '../chatTools.ts';
import { captionOf } from './checkWords.ts';

interface ProofProps {
  wishes: Wish[];
  shown: number;
}

export function Proof({ wishes, shown }: ProofProps) {
  const { showLarge } = useChatTools();
  const wish = wishes[shown];
  if (!wish?.picture) return null;
  const { picture, words } = wish;
  return (
    <figure className="m-0 min-w-0">
      <button
        type="button"
        aria-label={`Show the picture of “${words}” large`}
        onClick={() => showLarge(fileAddress(picture), 'image', words)}
        className="relative block aspect-look w-full overflow-hidden rounded-panel bg-raised outline -outline-offset-1 outline-picture"
      >
        {wishes.map((each, place) =>
          each.picture ? (
            <img
              key={each.picture}
              src={fileAddress(each.picture)}
              alt=""
              className={cn(
                'proof-picture absolute inset-0 size-full object-cover',
                place === shown ? 'opacity-100' : 'opacity-0',
              )}
            />
          ) : null,
        )}
      </button>
      <figcaption aria-live="polite" className="mt-9 min-h-20 text-detail wrap-anywhere text-dim">
        {captionOf(wish)}
      </figcaption>
    </figure>
  );
}
