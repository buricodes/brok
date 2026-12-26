import { useState } from 'react';
import type { AboutLine as Line } from '@shared/aboutYou.ts';
import { SoftButton } from '@/components/SoftButton.tsx';
import { WordButton } from '@/components/WordButton.tsx';
import type { TeamMember } from '@/lib/team.ts';
import { AboutLine } from './AboutLine.tsx';
import { EyesOf } from './EyesOf.tsx';
import { useAbout } from './useAbout.ts';

interface AboutPageProps {
  bots: TeamMember[];
  mainBot: string;
  userName: string;
  onSaid: (words: string) => void;
}

function lineOnTop(lines: Line[], bot: TeamMember | undefined) {
  if (!bot) return 'Bots fill in forms with this. Press a face to change who may use a line.';
  const filled = lines.filter(({ value }) => value);
  const seen = filled.filter(({ bots }) => bots.includes(bot.id)).length;
  return `${bot.name} sees ${seen} of ${filled.length} lines. Press its face on a line to change that.`;
}

export function AboutPage({ bots, mainBot, userName, onSaid }: AboutPageProps) {
  const about = useAbout(onSaid);
  const [eyes, setEyes] = useState('');
  const { about: news, problem } = about;
  const looking = bots.find(({ id }) => id === eyes);
  if (!news) return problem ? <p className="px-60 text-control text-dim">{problem}</p> : null;
  return (
    <div className="@container mx-auto max-w-about px-32 pb-40">
      <h1 className="m-0 text-title font-semibold tracking-title">About you</h1>
      <p aria-live="polite" className="m-0 mt-2 text-control text-dim">
        {lineOnTop(news.lines, looking)}
      </p>
      <EyesOf {...{ bots, mainBot, userName }} chosen={looking?.id ?? ''} onChoose={setEyes} />
      <ul className="m-0 mt-14 grid list-none grid-cols-1 gap-x-44 p-0 @form:grid-cols-2">
        {news.lines.map(line => (
          <AboutLine key={line.id} {...{ line, bots, mainBot, looking, about }} />
        ))}
      </ul>
      <div className="mt-18 flex flex-wrap items-center gap-8">
        <SoftButton disabled={about.isPending} onClick={() => void about.add()}>
          Add a line
        </SoftButton>
        {news.hasContacts && (
          <WordButton
            className="text-control text-muted"
            disabled={about.isPending}
            onClick={() => void about.takeFromContacts()}
          >
            Take it from Contacts
          </WordButton>
        )}
      </div>
    </div>
  );
}
