import { LONGEST, type AboutLine as Line } from '@shared/aboutYou.ts';
import { cn } from '@/lib/cn.ts';
import type { TeamMember } from '@/lib/team.ts';
import { useSecondPress } from '@/lib/useSecondPress.ts';
import { useSavedText } from '@/lib/useSavedText.ts';
import { LineFaces } from './LineFaces.tsx';
import type { About } from './useAbout.ts';

interface AboutLineProps {
  line: Line;
  bots: TeamMember[];
  mainBot: string;
  looking: TeamMember | undefined;
  about: About;
}

const FIELD = 'block w-full min-w-0 border-0 bg-transparent p-0 outline-none';

export function AboutLine({ line, bots, mainBot, looking, about }: AboutLineProps) {
  const name = line.label || 'New line';
  const isUnseen = !!looking && !!line.value && !line.bots.includes(looking.id);
  return (
    <li className="group/line relative border-0 border-b border-solid border-line py-9 focus-within:border-pink-mid">
      <div className="flex h-24 items-center gap-8">
        <LineField
          key={line.label}
          name={`Name of the line ${name}`}
          placeholder="What it is"
          longest={LONGEST.label}
          value={line.label}
          onSave={label => about.write(line, { label })}
          className="flex-1 text-small text-dim"
        />
        <RemoveLine name={name} onRemove={() => void about.remove(line)} />
        <LineFaces
          {...{ name, bots, mainBot, looking }}
          allowed={line.bots}
          onToggle={(bot, isAllowed) => void about.allow(line, bot, isAllowed)}
        />
      </div>
      <LineField
        key={line.value}
        name={name}
        placeholder="Not written down yet"
        longest={LONGEST.value}
        value={line.value}
        onSave={value => about.write(line, { value })}
        className={cn(
          'about-value h-26 text-body text-text',
          isUnseen && 'opacity-45 blur-unseen focus:opacity-100 focus:blur-none',
        )}
      />
    </li>
  );
}

interface LineFieldProps {
  name: string;
  placeholder: string;
  longest: number;
  value: string;
  onSave: (text: string) => Promise<unknown>;
  className: string;
}

function LineField({ name, placeholder, longest, value, onSave, className }: LineFieldProps) {
  const { text, setText, save } = useSavedText(value, async typed => {
    const saved = await onSave(typed.trim());
    return saved ? typed.trim() : typed;
  });
  return (
    <input
      aria-label={name}
      title={text}
      placeholder={placeholder}
      maxLength={longest}
      autoComplete="off"
      value={text}
      onChange={event => setText(event.target.value)}
      onBlur={() => void save()}
      onKeyDown={event => event.key === 'Enter' && event.currentTarget.blur()}
      className={cn(FIELD, className)}
    />
  );
}

function RemoveLine({ name, onRemove }: { name: string; onRemove: () => void }) {
  const { pressed, press } = useSecondPress();
  return (
    <button
      type="button"
      aria-label={pressed ? `Press again to remove ${name}` : `Remove ${name}`}
      onClick={() => press('remove', onRemove)}
      className={cn(
        'h-24 flex-none rounded-small px-4 text-label text-count hover:text-text focus-visible:opacity-100',
        pressed
          ? 'text-pink-soft'
          : 'opacity-0 group-focus-within/line:opacity-100 group-hover/line:opacity-100',
      )}
    >
      {pressed ? 'Press again' : 'Remove'}
    </button>
  );
}
