import { useState } from 'react';
import type { GoogleFiles } from '@shared/googleFiles.ts';
import { ProblemNote } from '@/components/ProblemNote.tsx';
import { useRememberedCount } from '@/lib/useRememberedCount.ts';
import type { Team } from '../access/BotAccess.tsx';
import { useNewIds } from '../access/useNewIds.ts';
import { SettingsPage } from '../SettingsPage.tsx';
import { FileList, type FileListProps } from './FileList.tsx';
import { GoogleAccounts } from './GoogleAccounts.tsx';
import { GoogleKey } from './GoogleKey.tsx';
import { PickFiles } from './PickFiles.tsx';
import { WaitingGoogle } from './WaitingGoogle.tsx';
import { useGoogleChanges, useGoogleFiles } from './useGoogleFiles.ts';

const USUAL_FILES = 2;

interface GoogleSettingsProps extends Team {
  onSaid: (message: string) => void;
}

export function GoogleSettings(props: GoogleSettingsProps) {
  const { data, error } = useGoogleFiles();
  const wasReady = useRememberedCount('google-ready', 0, data && Number(data.ready));
  const files = useRememberedCount('google-files', USUAL_FILES, data?.files.length);
  return (
    <SettingsPage
      title="Google files"
      description="Your Bots can open and change only the files you pick here. They see nothing else in your Drive."
    >
      {data && <Google google={data} {...props} />}
      {!data && error && <ProblemNote message={error.message} />}
      {!data && !error && <WaitingGoogle isReady={!!wasReady} files={files} />}
    </SettingsPage>
  );
}

function Google({ google, onSaid, team, mainBot }: GoogleSettingsProps & { google: GoogleFiles }) {
  const { files, accounts, ready } = google;
  const changes = useGoogleChanges(onSaid);
  const isNew = useNewIds(files.map(file => file.id));
  const [leaving, setLeaving] = useState('');
  const picked = files.filter(file => !file.made);
  const lists: Omit<FileListProps, 'files' | 'title'> = {
    showsAccount: accounts.length > 1,
    isNew,
    leaving,
    onLeaving: setLeaving,
    changes,
    team,
    mainBot,
  };
  return (
    <>
      {ready ? <PickFiles google={google} changes={changes} /> : <GoogleKey onSave={changes.saveKey} />}
      <FileList title="Files you picked" hint="Click a face to let that Bot in" files={picked} {...lists} />
      {ready && !picked.length && (
        <p className="mt-14 max-w-note text-pretty text-dim">
          No files yet. Pick a sheet, a document or slides, and your Bots can work in them.
        </p>
      )}
      <FileList title="Made by your Bots" files={files.filter(file => file.made)} {...lists} />
      {(ready || accounts.length > 0) && (
        <GoogleAccounts accounts={accounts} leaving={leaving} onLeaving={setLeaving} changes={changes} />
      )}
    </>
  );
}
