import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { BackgroundItem } from '@shared/sidePanel.ts';
import { SoftButton } from '@/components/SoftButton.tsx';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import { uploadFile } from '@/lib/uploadFile.ts';
import type { SideActions, SideBot } from '../sidePanel.ts';
import { SIDE_CONTENT } from '../useSideContent.ts';
import { KeptThing } from './KeptThing.tsx';

type BackgroundProps = Pick<SideActions, 'onProblem'> & { bot: SideBot; items: BackgroundItem[] };

export function Background({ bot, items, onProblem }: BackgroundProps) {
  const [text, setText] = useState('');
  const { addWords, addFiles, remove } = useBackground(bot.id, onProblem);
  return (
    <>
      <p className="m-0 mb-12 text-detail leading-19 text-pretty text-text-soft">
        {`Things ${bot.name} keeps in mind for all its work: notes about you, a project, a link it should know, a file to read.`}
      </p>
      <textarea
        rows={3}
        value={text}
        placeholder="Paste a note or a link"
        aria-label={`Note or link for ${bot.name}`}
        onChange={event => setText(event.target.value)}
        className="min-h-76 w-full resize-y rounded-menu border border-line bg-raised px-12 py-10 text-detail leading-19 text-text outline-none focus:border-fill-strong"
      />
      <div className="mt-8 mb-18 flex justify-end gap-8">
        <FileButton onFiles={files => void addFiles(files)} />
        <SoftButton look="primary" onClick={() => void addWords(text, () => setText(''))}>
          Add
        </SoftButton>
      </div>
      {items.length ? (
        <div className="border-t border-line">
          {items.map(item => (
            <KeptThing
              key={item.id}
              item={item}
              agentId={bot.id}
              onRemove={() => void remove(item.id)}
              onProblem={onProblem}
            />
          ))}
        </div>
      ) : (
        <div className="mt-6 py-6 text-label text-text-quiet">Nothing yet.</div>
      )}
    </>
  );
}

function useBackground(agentId: string, onProblem: (problem: string) => void) {
  const queries = useQueryClient();
  const reload = () => void queries.invalidateQueries({ queryKey: [SIDE_CONTENT] });
  const tell = (problem: unknown) => onProblem(wordsOf(problem));

  async function add(thing: { text: string } | { path: string; name: string }, onAdded?: () => void) {
    try {
      await callBrok('background-add', { agentId, ...thing }, doneSchema);
      onAdded?.();
      reload();
    } catch (problem) {
      tell(problem);
    }
  }
  return {
    addWords: (text: string, onAdded: () => void) => add({ text }, onAdded),
    async addFiles(files: File[]) {
      for (const file of files) {
        try {
          const { path } = await uploadFile(agentId, file, 'Upload failed');
          await add({ path, name: file.name });
        } catch (problem) {
          tell(problem);
        }
      }
    },
    async remove(id: string) {
      await callBrok('background-remove', { agentId, id }, doneSchema).catch(tell);
      reload();
    },
  };
}

function FileButton({ onFiles }: { onFiles: (files: File[]) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        aria-label="Files to add"
        onChange={event => {
          onFiles([...(event.target.files ?? [])]);
          event.target.value = '';
        }}
      />
      <SoftButton onClick={() => picker.current?.click()}>Add a file</SoftButton>
    </>
  );
}
