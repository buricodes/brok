import { useMemo, useState } from 'react';
import type { SkillVersion } from '@shared/skillStory.ts';
import { SoftButton } from '@/components/SoftButton.tsx';
import { PlainButton } from './PlainButton.tsx';
import { SkillText } from './SkillText.tsx';
import { compareText, type ComparedLine } from './text/compareText.ts';
import { shapeLines, type SkillLineShape } from './text/shapeLines.ts';
import type { useSkill } from './useSkill.ts';
import { versionName } from './words.ts';

interface ShownVersionProps {
  versions: SkillVersion[];
  botName: string;
  skill: ReturnType<typeof useSkill>;
}

function linesOfVersion(versions: SkillVersion[], place: number) {
  const text = versions[place]?.body ?? '';
  const before = versions[place - 1]?.body;
  const lines: ComparedLine[] =
    before === undefined
      ? text.split('\n').map(line => ({ change: 'same', text: line }))
      : compareText(before, text);
  return shapeLines(lines);
}

const hasGoneWords = ({ change, words }: SkillLineShape) =>
  change === 'gone' || !!words?.some(run => !run.isSame && run.gone.trim());

function titleOf(place: number, count: number) {
  if (place) return `Changed since the ${versionName(place - 1).toLowerCase()}`;
  return count > 1 ? 'How it began' : 'The skill as it is';
}

export function ShownVersion({ versions, botName, skill }: ShownVersionProps) {
  const [showsGone, setShowsGone] = useState(true);
  const [opened, setOpened] = useState<Record<number, number[]>>({});
  const { chosen, canUndo, isBusy } = skill;
  const lines = useMemo(() => linesOfVersion(versions, chosen), [versions, chosen]);
  const hasGone = lines.some(hasGoneWords);
  const openedHere = opened[chosen] ?? [];
  const isNewest = chosen === versions.length - 1;
  return (
    <section className="min-w-0">
      <div className="flex min-h-36 flex-wrap items-center gap-x-12 gap-y-6">
        <h2 aria-live="polite" className="m-0 min-w-200 flex-1 text-heading font-semibold tracking-ask">
          {titleOf(chosen, versions.length)}
        </h2>
        {isNewest && <PlainButton onClick={skill.openFile}>Open the file</PlainButton>}
        {!isNewest && !canUndo && (
          <SoftButton
            disabled={isBusy}
            onClick={() => skill.use(versions[chosen]?.key ?? 0)}
            className="press-motion active:scale-96"
          >
            Go back to this one
          </SoftButton>
        )}
      </div>
      {canUndo && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 motion-safe:animate-skill-notice">
          <span role="status">{`${botName} uses this version from now on.`}</span>
          <PlainButton disabled={isBusy} onClick={skill.undo}>
            Undo
          </PlainButton>
        </div>
      )}
      {lines.some(({ change }) => change !== 'same') && (
        <ColorKey hasGone={hasGone} showsGone={showsGone} onChange={setShowsGone} />
      )}
      <SkillText
        key={chosen}
        lines={lines}
        showsGone={showsGone}
        hasFolds={chosen > 0}
        opened={openedHere}
        onOpen={place => setOpened({ ...opened, [chosen]: [...openedHere, place] })}
      />
    </section>
  );
}

interface ColorKeyProps {
  hasGone: boolean;
  showsGone: boolean;
  onChange: (showsGone: boolean) => void;
}

const ColorKey = ({ hasGone, showsGone, onChange }: ColorKeyProps) => (
  <div className="flex min-h-32 flex-wrap items-center gap-x-18 gap-y-4 text-action leading-20 text-dim">
    <span>
      <i className="me-7 inline-block size-12 rounded-bar bg-pink/40 align-swatch" />
      New words
    </span>
    {hasGone && showsGone && (
      <span>
        <s className="text-close">Taken out</s>
      </span>
    )}
    {hasGone && (
      <PlainButton isSmall aria-pressed={!showsGone} onClick={() => onChange(!showsGone)}>
        {showsGone ? 'Show only the new text' : 'Show what was taken out'}
      </PlainButton>
    )}
  </div>
);
