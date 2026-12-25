import { UpdateRow, type UpdateRowNews } from './UpdateRow.tsx';
import type { UpdateWords } from './updateWords.ts';

export interface FooterNews {
  initial: string;
  update: UpdateRowNews | null;
}

interface FooterProps {
  news: FooterNews;
  onAccount: (button: HTMLElement) => void;
  onConnectApps: () => void;
  onUpdate: (action: NonNullable<UpdateWords['action']>) => void;
}

export function Footer({ news, onAccount, onConnectApps, onUpdate }: FooterProps) {
  return (
    <>
      {news.update && <UpdateRow {...news.update} onAction={onUpdate} />}
      <div className="flex flex-none items-center gap-8 px-16 pt-12 pb-16">
        <button
          type="button"
          id="meBtn"
          onClick={event => onAccount(event.currentTarget)}
          title="Settings"
          className="grid size-36 flex-none place-items-center rounded-half bg-raised text-detail leading-22 font-semibold text-text-soft hover:bg-raised-hover hover:text-text"
        >
          {news.initial}
        </button>
        <button
          type="button"
          onClick={onConnectApps}
          className="inline-flex h-36 flex-1 items-center justify-center rounded-full bg-raised px-16 text-control leading-22 font-medium hover:bg-raised-hover"
        >
          Connect apps
        </button>
      </div>
    </>
  );
}
