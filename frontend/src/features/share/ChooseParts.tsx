import type { SharedParts } from '@shared/botFile.ts';
import { SoftButton } from '@/components/SoftButton.tsx';
import { Switch } from '@/components/Switch.tsx';
import { WordButton } from '@/components/WordButton.tsx';
import { FileLine } from './FileLine.tsx';
import { PrivateThings } from './PrivateThings.tsx';
import { Buttons, Heading } from './ShareScreen.tsx';
import type { Sharing } from './useSharing.ts';
import { isMac, many, namesOf, numberWord } from './words.ts';

function skillsNote({ skills, extras }: SharedParts) {
  if (!extras) return namesOf(skills);
  return `${namesOf(skills)}. ${extras === 1 ? 'One has' : `${numberWord(extras)} have`} extra files, which stay here`;
}

function takenOut({ parts, kept }: Sharing) {
  const count = parts?.found.filter(({ id }) => !kept.includes(id)).length;
  return count ? ` ${many(count, 'private thing')} ${count === 1 ? 'is' : 'are'} taken out.` : '';
}

export function ChooseParts({ sharing }: { sharing: Sharing }) {
  const { parts, sends, flip, isSaving, save, look } = sharing;
  return (
    <>
      <Heading>Goes along</Heading>
      <FileLine title="What it is for, and its face" note="Always part of the file" />
      {!parts && (
        <p role="status" className="m-0 mt-10 text-note text-pretty text-text-soft">
          Looking for private things in it…
        </p>
      )}
      {parts && parts.skills.length > 0 && (
        <FileLine title={many(parts.skills.length, 'skill')} note={skillsNote(parts)}>
          <Switch
            look="pink"
            label="Send its skills along"
            isOn={sends.skills}
            onChange={() => flip('skills')}
          />
        </FileLine>
      )}
      {parts && parts.routines.length > 0 && (
        <FileLine title={many(parts.routines.length, 'routine')} note="They arrive paused">
          <Switch
            look="pink"
            label="Send its routines along"
            isOn={sends.routines}
            onChange={() => flip('routines')}
          />
        </FileLine>
      )}
      {parts && <PrivateThings parts={parts} kept={sharing.kept} onKeep={sharing.keep} />}
      <p className="m-0 mt-18 max-w-no-rules text-pretty text-text-soft">
        {`Chats, memories, logins and keys never leave ${isMac() ? 'your Mac' : 'this computer'}.${takenOut(sharing)}`}
      </p>
      <Buttons>
        <SoftButton look="primary" disabled={!parts || isSaving} onClick={save}>
          {isSaving ? 'Saving' : 'Save the file'}
        </SoftButton>
        <SoftButton disabled={!parts} onClick={() => look('read')}>
          Read the whole file first
        </SoftButton>
        <WordButton className="text-muted" disabled={!parts} onClick={() => look('friend')}>
          See what your friend gets
        </WordButton>
      </Buttons>
    </>
  );
}
