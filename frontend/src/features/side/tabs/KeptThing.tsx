import type { BackgroundItem } from '@shared/sidePanel.ts';
import { cn } from '@/lib/cn.ts';
import { safeAddress } from '@/lib/safeAddress.ts';
import { PathButton } from '../PathButton.tsx';
import { SideIcon } from '../SideIcon.tsx';
import { dayWords, noteWords } from '../words.ts';

interface KeptThingProps {
  item: BackgroundItem;
  agentId: string;
  onRemove: () => void;
  onProblem: (problem: string) => void;
}

export function KeptThing({ item, agentId, onRemove, onProblem }: KeptThingProps) {
  return (
    <div data-kept-thing={item.id} className="flex items-start gap-10 border-b border-line py-11">
      <SideIcon
        name={item.kind === 'link' ? 'link' : 'file'}
        className="mt-3 size-16 flex-none text-text-quiet"
      />
      <div className="min-w-0 flex-1">
        <Title item={item} agentId={agentId} onProblem={onProblem} />
        <small className="mt-2 block text-label leading-17 wrap-anywhere text-text-quiet">
          {noteOf(item)}
        </small>
      </div>
      <button
        type="button"
        data-remove-kept
        aria-label={`Remove ${item.title}`}
        onClick={onRemove}
        className="size-26 flex-none rounded-half text-paste leading-none text-text-quiet hover:bg-fill hover:text-text"
      >
        ×
      </button>
    </div>
  );
}

function noteOf(item: BackgroundItem) {
  if (item.kind === 'text') return noteWords(item.text);
  return item.missing ? 'This file has moved or been deleted' : dayWords(item.at);
}

const TITLE = 'block max-w-full truncate text-left text-option leading-22 font-medium';
const PRESSABLE = 'underline-offset-3 hover:underline';

function Title({ item, agentId, onProblem }: Omit<KeptThingProps, 'onRemove'>) {
  const color = item.missing ? 'text-text-quiet line-through' : 'text-text';
  if (item.kind === 'text') return <b className={cn(TITLE, color)}>{item.title}</b>;
  if (item.kind === 'file')
    return (
      <PathButton
        path={item.path}
        agentId={agentId}
        onProblem={onProblem}
        className={cn(TITLE, PRESSABLE, color)}
      >
        {item.title}
      </PathButton>
    );
  return (
    <a
      href={safeAddress(item.url) || undefined}
      target="_blank"
      rel="noreferrer"
      className={cn(TITLE, PRESSABLE, 'no-underline', color)}
    >
      {item.title}
    </a>
  );
}
