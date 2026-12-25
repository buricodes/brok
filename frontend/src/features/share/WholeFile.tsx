import type { ReactNode } from 'react';
import type { BotFile } from '@shared/botFile.ts';
import { Heading } from './ShareScreen.tsx';

const FEW_SKILLS = 3;

const Words = ({ children }: { children: string }) => (
  <pre className="m-0 mt-6 pb-12 font-mono text-file-words whitespace-pre-wrap wrap-anywhere text-file-text">
    {children}
  </pre>
);

function Part({ title, isOpen, children }: { title: string; isOpen?: boolean; children: ReactNode }) {
  return (
    <details open={isOpen} className="border-b border-rule">
      <summary className="min-h-42 cursor-default py-11 font-strong wrap-anywhere">{title}</summary>
      {children}
    </details>
  );
}

export function WholeFile({ file }: { file: BotFile }) {
  const { purpose, instructions, skills, routines } = file;
  return (
    <div className="max-w-deck-note">
      {purpose && (
        <>
          <Heading>What it is for</Heading>
          <p className="m-0 mt-4 text-pretty text-text-soft">{purpose}</p>
        </>
      )}
      {instructions && (
        <>
          <Heading>Instructions</Heading>
          <Words>{instructions}</Words>
        </>
      )}
      {skills.map(({ name, description, content }, place) => (
        <Part key={place} title={`Skill: ${name}`} isOpen={skills.length < FEW_SKILLS}>
          {description && <p className="m-0 mt-4 text-pretty text-text-soft">{description}</p>}
          <Words>{content}</Words>
        </Part>
      ))}
      {routines.map(({ name, prompt }, place) => (
        <Part key={place} title={`Routine: ${name}`}>
          <Words>{prompt}</Words>
        </Part>
      ))}
    </div>
  );
}
