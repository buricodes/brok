import type { ReactNode, Ref } from 'react';
import { Face } from '@/components/Face.tsx';
import { SoftButton } from '@/components/SoftButton.tsx';
import { LookPicker, type Look } from '@/components/LookPicker.tsx';

const LONGEST_NAME = 40;

interface BotDialogProps {
  heading: string;
  name: string;
  look: Look;
  faceName: string;
  face?: Ref<HTMLDivElement>;
  confirm: string;
  isBusy: boolean;
  isNew?: boolean;
  note?: string;
  children: ReactNode;
  onName: (name: string) => void;
  onLook: (look: Look) => void;
  onConfirm: () => void;
  onClose: () => void;
}

export function BotDialog({ heading, name, look, onLook, note, children, ...props }: BotDialogProps) {
  const { faceName, face, confirm, isBusy, isNew, onName, onConfirm, onClose } = props;
  const canConfirm = !!name.trim() && !isBusy;
  return (
    <form
      onSubmit={event => {
        event.preventDefault();
        if (canConfirm) onConfirm();
      }}
      className="w-dialog max-w-full overflow-hidden rounded-bubble bg-raised shadow-dialog"
    >
      <div className="flex items-center border-b border-line py-12 pr-12 pl-16">
        <b className="flex-1 text-control leading-22 font-semibold">{heading}</b>
        <CloseButton onClose={onClose} />
      </div>
      <div className="px-16 pt-20 pb-18">
        <div className="mb-12 grid h-120 place-items-center">
          <div ref={face}>
            <Face bot={{ id: faceName, name, ...look }} mainBot="" size={110} className="*:scale-114" />
          </div>
        </div>
        <input
          value={name}
          aria-label="Name"
          placeholder={isNew ? 'Name your Bot' : undefined}
          autoFocus={isNew}
          autoComplete="off"
          maxLength={LONGEST_NAME}
          onChange={event => onName(event.target.value)}
          className="h-36 w-full rounded-field border border-fill-strong bg-transparent px-10 py-7 text-center text-control leading-22 outline-none focus:border-text"
        />
        <LookPicker look={look} onChange={onLook} />
        {note !== undefined && (
          <p aria-live="polite" className="m-0 mt-16 text-center text-small text-text-quiet">
            {note}
          </p>
        )}
      </div>
      <div className="flex items-center gap-8 border-t border-line p-12">
        {children}
        <span className="flex-1" />
        <SoftButton onClick={onClose}>Cancel</SoftButton>
        <SoftButton look="primary" type="submit" disabled={!canConfirm}>
          {confirm}
        </SoftButton>
      </div>
    </form>
  );
}

const CloseButton = ({ onClose }: { onClose: () => void }) => (
  <button
    type="button"
    title="Close"
    aria-label="Close"
    onClick={onClose}
    className="grid size-28 place-items-center rounded-half text-text hover:bg-fill"
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="size-18">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  </button>
);

export const QuietButton = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    className="px-6 text-detail leading-22 text-text-quiet not-first:ms-4 hover:text-text"
  >
    {children}
  </button>
);
