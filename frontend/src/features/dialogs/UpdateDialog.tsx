import { useState } from 'react';
import { FormattedText } from '@/components/formattedText/FormattedText.tsx';
import { SoftButton } from '@/components/SoftButton.tsx';
import { postToBrok } from '@/lib/api.ts';
import { safeAddress } from '@/lib/safeAddress.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

const FIRST_LINE = /^\s*\*\*New in Brok [^*]*\*\*\s*/;

interface UpdateDialogProps {
  latest: string;
  current: string;
  notes: string;
  address: string;
  canInstall: boolean;
  onStarted: () => void;
  onProblem: (problem: string) => void;
  onClose: () => void;
}

export function UpdateDialog(props: UpdateDialogProps) {
  const { latest, current, notes, address, canInstall, onStarted, onProblem, onClose } = props;
  const [isBusy, setIsBusy] = useState(false);
  const news = notes.replace(FIRST_LINE, '');

  async function install() {
    setIsBusy(true);
    try {
      await postToBrok('/brok/update/install', {}, doneSchema);
      onStarted();
    } catch (problem) {
      onProblem(wordsOf(problem));
      setIsBusy(false);
    }
  }

  return (
    <div className="w-dialog max-w-full rounded-bubble bg-raised p-20 shadow-dialog">
      <h2 className="m-0 text-update leading-22 font-semibold">{`Brok ${latest} is ready`}</h2>
      <p className="m-0 mt-2 text-small text-text-quiet">{`You have ${current}`}</p>
      {news && (
        <div
          tabIndex={0}
          role="region"
          aria-label="What is new"
          className="-mx-20 mt-16 max-h-300 overflow-auto overscroll-contain border-y border-line px-20 py-14 text-update-notes text-text-soft update-notes"
        >
          <FormattedText text={news} />
        </div>
      )}
      <p className="m-0 mt-14 mb-16 text-label leading-17 text-text-quiet">
        {canInstall ? (
          'Brok closes for a moment while it updates, then opens again. Your Bots, chats and settings stay as they are.'
        ) : (
          <>
            This copy of Brok was not set up with the installer. Run the install command again to update, or
            download it from{' '}
            <a href={safeAddress(address)} target="_blank" rel="noreferrer">
              the release page
            </a>
            .
          </>
        )}
      </p>
      <div className="flex justify-end gap-8">
        <SoftButton onClick={onClose}>Later</SoftButton>
        {canInstall && (
          <SoftButton look="primary" disabled={isBusy} onClick={() => void install()}>
            {isBusy ? 'Updating…' : 'Update now'}
          </SoftButton>
        )}
      </div>
    </div>
  );
}
