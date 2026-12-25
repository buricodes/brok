import { cn } from '@/lib/cn.ts';
import { useChatTools } from '../chatTools.ts';
import { wordsOf } from '@/lib/saving.ts';
import { rawDetails } from './rawDetails.ts';

interface DetailsButtonProps {
  isOpen: boolean;
  onToggle: () => void;
  isSmall?: boolean;
}

export const LINK_BUTTON =
  'failure-link-motion inline-flex items-center gap-4 rounded-pill px-8 hover:text-text';

export const DetailsButton = ({ isOpen, onToggle, isSmall }: DetailsButtonProps) => (
  <button
    type="button"
    aria-expanded={isOpen}
    onClick={onToggle}
    className={cn(
      LINK_BUTTON,
      isSmall ? 'h-28 text-label leading-16 text-text-quiet' : 'h-32 text-small leading-22 text-text-soft',
    )}
  >
    Details
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('failure-chevron-motion size-12', isOpen && '-scale-y-100')}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  </button>
);

async function copy(text: string, note: (words: string) => void) {
  try {
    await navigator.clipboard.writeText(text);
    note('Details copied');
  } catch (problem) {
    note(wordsOf(problem));
  }
}

export function Details({ isOpen, text }: { isOpen: boolean; text: string }) {
  const { note } = useChatTools();
  return (
    <div
      className={cn(
        'grid',
        isOpen
          ? 'failure-details-open-motion visible grid-rows-[1fr] opacity-100'
          : 'failure-details-motion invisible grid-rows-[0fr] opacity-0',
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <dl className="m-0 mt-8 grid max-h-220 gap-8 overflow-auto overscroll-contain border-0 border-l border-solid border-fill-strong ps-12">
          {rawDetails(text).map(([name, words]) => (
            <div key={name}>
              <dt className="text-label text-text-quiet">{name}</dt>
              <dd className="m-0 font-code text-label leading-18 text-text-soft select-text wrap-anywhere">
                {words}
              </dd>
            </div>
          ))}
        </dl>
        <button
          type="button"
          onClick={() => copy(text, note)}
          className="failure-button-motion mt-8 mb-2 ml-4 h-28 rounded-pill px-8 text-label leading-22 text-text-soft hover:text-text motion-safe:active:scale-97"
        >
          Copy details
        </button>
      </div>
    </div>
  );
}
