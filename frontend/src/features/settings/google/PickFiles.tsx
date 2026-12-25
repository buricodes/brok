import type { GoogleFiles } from '@shared/googleFiles.ts';
import { Button } from '@/components/Button.tsx';
import type { GoogleChanges } from './useGoogleFiles.ts';

interface PickFilesProps {
  google: GoogleFiles;
  changes: GoogleChanges;
}

export function PickFiles({ google, changes }: PickFilesProps) {
  const { wait: isWaiting, fault, added, accounts } = google;
  const signedOut = accounts.filter(account => account.out).map(account => account.email);
  const pickWords = signedOut.length ? 'Sign in and pick again' : 'Pick files in Google';
  return (
    <>
      <div className="mt-18 flex min-h-36 flex-wrap items-center gap-10">
        {isWaiting && (
          <span role="status" className="shimmer animate-shimmer">
            Pick your files in the browser window
          </span>
        )}
        <Button
          look={isWaiting ? 'plain' : 'primary'}
          onClick={isWaiting ? changes.openPickerAgain : changes.pick}
        >
          {isWaiting ? 'Open it again' : pickWords}
        </Button>
        {isWaiting && <Button onClick={changes.stopPicking}>Cancel</Button>}
        {!isWaiting && added > 0 && (
          <span role="status" className="animate-up-in text-detail">
            {added === 1 ? 'One file added' : `${added} files added`}
          </span>
        )}
      </div>
      {fault && !isWaiting && <Alert words={fault} />}
      {signedOut.length > 0 && <Alert words={`Google signed you out of ${signedOut.join(' and ')}.`} />}
    </>
  );
}

const Alert = ({ words }: { words: string }) => (
  <p role="alert" className="mt-12 text-pretty text-problem">
    {words}
  </p>
);
