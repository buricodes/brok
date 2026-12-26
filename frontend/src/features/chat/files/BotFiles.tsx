import type { ChatRow } from '@shared/chat.ts';
import { KeepChatAtEnd } from '@/components/KeepChatAtEnd.tsx';
import { saveFiles } from '@/lib/chatFiles.ts';
import { useSaving } from '@/lib/useSaving.ts';
import type { ChatAround } from '../chat.ts';
import { From } from '../messages/MessageRow.tsx';
import { botFileOf } from './chatFile.ts';
import { FileList } from './FileList.tsx';
import { SaveLine } from './SaveLine.tsx';

const NEAR_END = 140;

export function BotFiles({ rows, around }: { rows: ChatRow[]; around: ChatAround }) {
  const saving = useSaving();
  const files = rows.map(botFileOf);
  const author = rows[0]?.b.author;
  const save = (places: string[]) => saving.save(() => saveFiles(places));
  return (
    <KeepChatAtEnd within={NEAR_END}>
      <div className="@container flex flex-col items-start gap-2 pt-10 pb-2">
        {author && (
          <From mate={around.team.find(({ id }) => id === author.id)} mainBot={around.mainBot}>
            {author.name}
          </From>
        )}
        <FileList files={files} onSave={save} />
        <SaveLine
          saving={saving}
          count={files.length}
          onSaveAll={() => save(files.map(({ place }) => place))}
        />
      </div>
    </KeepChatAtEnd>
  );
}
