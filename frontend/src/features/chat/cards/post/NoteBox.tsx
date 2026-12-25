import type { ReactNode } from 'react';
import { useChatTools } from '../../chatTools.ts';
import { CardButton } from '../shared/CardButton.tsx';
import { DoneIcon } from '../shared/CardIcons.tsx';
import { CardLink } from '../shared/CardLink.tsx';
import { Actions, CardTitle } from '../shared/CardWords.tsx';
import type { NoteButton, PostNote } from './postNotes.ts';
import type { PostTools } from './usePost.ts';

export const NoteFrame = ({ title, words, hasTick, isWorking, children }: NoteFrameProps) => (
  <div className="mt-8 animate-tile-up">
    <CardTitle className="text-body">
      {hasTick && <DoneIcon size={16} className="flex-none" />}
      {isWorking ? <span className="working-when-still">{title}</span> : title}
    </CardTitle>
    <p className="m-0 text-pretty wrap-anywhere text-text-soft">{words}</p>
    {children}
  </div>
);

interface NoteFrameProps extends Pick<PostNote, 'title' | 'words' | 'hasTick' | 'isWorking'> {
  children?: ReactNode;
}

interface NoteBoxProps {
  note: PostNote;
  tools: PostTools;
}

export const NoteBox = ({ note, tools }: NoteBoxProps) => (
  <NoteFrame {...note}>
    {note.buttons.length > 0 && (
      <Actions>
        {note.buttons.map(button => (
          <NotePress key={button.press} button={button} tools={tools} />
        ))}
      </Actions>
    )}
  </NoteFrame>
);

function NotePress({ button, tools }: { button: NoteButton; tools: PostTools }) {
  const { openComputer } = useChatTools();
  const { press, words, look, isOff } = button;
  if (press === 'box')
    return (
      <CardButton look={look === 'primary' ? 'primary' : 'soft'} onClick={openComputer}>
        {words}
      </CardButton>
    );
  const rest = { onClick: () => tools.press(press), disabled: isOff || tools.isBusy(press) };
  if (look === 'link') return <CardLink {...rest}>{words}</CardLink>;
  return (
    <CardButton look={look ?? 'soft'} {...rest}>
      {words}
    </CardButton>
  );
}
