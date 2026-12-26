import type { MentionThing } from '../composer.ts';
import { MentionPicture } from './MentionList.tsx';

interface TokensProps {
  mentions: MentionThing[];
  mainBot: string;
  onRemove: (id: number) => void;
}

export const Tokens = ({ mentions, mainBot, onRemove }: TokensProps) => (
  <div className="flex max-w-1/2 flex-none flex-wrap gap-4 self-center @max-composer:order-first @max-composer:max-w-full @max-composer:basis-full">
    {mentions.map(({ id, mention }) => (
      <button
        key={id}
        type="button"
        title={`Remove ${mention.name}`}
        aria-label={`Remove ${mention.name}`}
        onClick={() => onRemove(id)}
        className="mention-token flex h-28 min-w-0 items-center gap-6 rounded-field bg-fill ps-6 pe-10 text-control font-medium hover:bg-chip-hover"
      >
        <MentionPicture mention={mention} mainBot={mainBot} />
        <span className="truncate">{mention.name}</span>
      </button>
    ))}
  </div>
);
