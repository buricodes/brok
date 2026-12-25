import type { ReactNode } from 'react';
import { Icon } from '@/components/Icon.tsx';
import type { ItemDetailProps } from './ItemDetail.tsx';
import { StillFace } from './StillFace.tsx';
import { momentInWords } from './times.ts';

export function DetailHeader({ entry, team, view }: ItemDetailProps) {
  const { id, botId, botName, at, read, need } = entry;
  return (
    <div className="flex items-center gap-12">
      <span className="h-45">
        <StillFace botId={botId} team={team} size={40} />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block font-semibold">{botName}</b>
        <small className="text-label leading-20 text-text-faint">{momentInWords(at)}</small>
      </span>
      {!need && (
        <span className="flex gap-4">
          <IconButton
            title={read ? 'Mark unread (U)' : 'Mark read (U)'}
            onClick={() => void view.changes.setRead(id, !read)}
          >
            <Icon name={read ? 'letter' : 'openLetter'} />
          </IconButton>
          <IconButton title="Delete (E)" label="Delete" onClick={() => void view.archive(entry)}>
            <Icon name="bin" />
          </IconButton>
        </span>
      )}
      <IconButton title="Close (Esc)" onClick={view.close}>
        <Icon name="cross" weight={1.8} />
      </IconButton>
    </div>
  );
}

interface IconButtonProps {
  title: string;
  label?: string;
  onClick: () => void;
  children: ReactNode;
}

function IconButton({ title, label, onClick, children }: IconButtonProps) {
  return (
    <button
      type="button"
      title={title}
      aria-label={label}
      onClick={onClick}
      className="grid size-32 place-items-center rounded-half px-6 py-1 text-text-quiet *:size-16 hover:bg-fill hover:text-text"
    >
      {children}
    </button>
  );
}
