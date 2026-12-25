import { useState } from 'react';
import type { BotFile } from '@shared/botFile.ts';
import { WordButton } from '@/components/WordButton.tsx';
import { cn } from '@/lib/cn.ts';
import { FileLine } from './FileLine.tsx';
import { Heading } from './ShareScreen.tsx';
import { WholeFile } from './WholeFile.tsx';
import { many } from './words.ts';

export function ComesWith({ file }: { file: BotFile }) {
  const [isOpen, setIsOpen] = useState(false);
  const { name, skills, routines, instructions } = file;
  return (
    <>
      <Heading>Comes with</Heading>
      <FileLine
        title={many(skills.length, 'skill')}
        note={skills.length > 0 && `Read them before you add ${name}`}
      >
        {(skills.length > 0 || instructions) && (
          <WordButton
            aria-expanded={isOpen}
            onClick={() => setIsOpen(!isOpen)}
            className="-mt-4 -mr-8 text-muted"
          >
            {isOpen ? 'Close' : 'Read'}
          </WordButton>
        )}
      </FileLine>
      <div
        className={cn(
          'grid',
          isOpen
            ? 'whole-file-open-motion grid-rows-[1fr] opacity-100'
            : 'whole-file-motion grid-rows-[0fr] opacity-0',
        )}
      >
        <div inert={!isOpen} className="min-w-0 overflow-hidden">
          <WholeFile file={file} />
        </div>
      </div>
      <FileLine
        title={many(routines.length, 'routine') + (routines.length ? ', paused' : '')}
        note={routines.length > 0 && 'Nothing runs until you start it'}
      />
      <FileLine
        title="Asks before it acts"
        note="A Bot from someone else has no logins and no rules of its own"
      />
    </>
  );
}
