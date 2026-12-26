import type { PrivateThing, SharedParts } from '@shared/botFile.ts';
import { WordButton } from '@/components/WordButton.tsx';
import { cn } from '@/lib/cn.ts';
import { Heading } from './ShareScreen.tsx';

const ALWAYS_OUT = ['key', 'path'];

interface PrivateThingsProps {
  parts: SharedParts;
  kept: string[];
  onKeep: (id: string) => void;
}

export function PrivateThings({ parts: { found, checked }, kept, onKeep }: PrivateThingsProps) {
  return (
    <>
      <Heading>Private things Brok found</Heading>
      {found.map(thing => (
        <PrivateLine
          key={thing.id}
          thing={thing}
          isKept={kept.includes(thing.id)}
          onKeep={() => onKeep(thing.id)}
        />
      ))}
      {!found.length && (
        <p className="m-0 mt-18 max-w-no-rules text-pretty text-text-soft">
          {checked ? 'Nothing private in it.' : 'No addresses, numbers or keys in it.'}
        </p>
      )}
      {!checked && (
        <p className="m-0 mt-14 border-s-2 border-level-ask ps-14 text-pretty text-warning-words">
          Brok could not check all of it for names this time. Read the file before you send it.
        </p>
      )}
    </>
  );
}

interface PrivateLineProps {
  thing: PrivateThing;
  isKept: boolean;
  onKeep: () => void;
}

function PrivateLine({ thing, isKept, onKeep }: PrivateLineProps) {
  const { kind, where, more, before, hit, after } = thing;
  const times = more ? `, and ${more} more ${more === 1 ? 'time' : 'times'}` : '';
  return (
    <div className="flex min-h-50 items-start gap-14 border-b border-rule py-12">
      <div className="min-w-0 flex-1">
        <b className="block font-strong wrap-anywhere">{`In ${where}${times}`}</b>
        <span className="block leading-24 wrap-anywhere text-text-soft">
          {before}
          <del
            className={cn(
              'relative box-decoration-clone no-underline',
              isKept ? 'text-brightest' : 'struck text-struck motion-safe:animate-strike',
            )}
          >
            {hit}
          </del>
          {after}
        </span>
      </div>
      {ALWAYS_OUT.includes(kind) ? (
        <small className="block flex-none text-note text-dim">Always taken out</small>
      ) : (
        <WordButton
          aria-label={`${isKept ? 'Take out' : 'Keep'} ${hit}`}
          onClick={onKeep}
          className="-mt-4 -mr-8 text-muted"
        >
          {isKept ? 'Take it out' : 'Keep it'}
        </WordButton>
      )}
    </div>
  );
}
