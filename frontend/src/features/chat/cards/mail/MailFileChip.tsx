import type { MailFile } from '@shared/mailCard.ts';
import { RemoveIcon } from '../shared/CardIcons.tsx';
import { sizeInWords } from './mailWords.ts';

const HAS_PICTURE = /\.(png|jpe?g|webp|gif|heic|pdf|csv|docx?|xlsx?|pptx?|mp4|mov|md|txt)$/i;

interface MailFileChipProps {
  file: MailFile;
  onRemove: () => void;
}

export const MailFileChip = ({ file: { path, name, size }, onRemove }: MailFileChipProps) => (
  <span className="inline-flex max-w-full animate-lift-row items-center gap-10">
    {HAS_PICTURE.test(name) && (
      <img
        src={`/brok/app/look?path=${encodeURIComponent(path)}`}
        alt=""
        onError={event => (event.currentTarget.hidden = true)}
        width="52"
        height="40"
        className="h-40 w-52 flex-none rounded-small bg-picture-back object-cover object-top outline-1 -outline-offset-1 outline-picture outline-solid [&[hidden]]:hidden"
      />
    )}
    <span title={name} className="min-w-0 truncate">
      {name}
    </span>
    <small className="flex-none text-note leading-22 text-text-quiet">{sizeInWords(size)}</small>
    <button
      type="button"
      aria-label={`Remove ${name}`}
      onClick={onRemove}
      className="moment-motion grid size-32 flex-none place-items-center rounded-half text-dim hover:bg-fill hover:text-brightest"
    >
      <RemoveIcon />
    </button>
  </span>
);
