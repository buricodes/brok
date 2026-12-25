export interface FooterNews {
  initial: string;
  update: { version: string; isInstalling: boolean } | null;
}

interface FooterProps {
  news: FooterNews;
  onAccount: (button: HTMLElement) => void;
  onConnectApps: () => void;
  onUpdate: () => void;
}

export function Footer({ news, onAccount, onConnectApps, onUpdate }: FooterProps) {
  return (
    <>
      {news.update && <UpdateRow {...news.update} onPress={onUpdate} />}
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

interface UpdateRowProps {
  version: string;
  isInstalling: boolean;
  onPress: () => void;
}

const UpdateRow = ({ version, isInstalling, onPress }: UpdateRowProps) => (
  <button
    type="button"
    onClick={onPress}
    className="mx-16 flex h-44 items-center gap-8 text-start text-control leading-20 font-medium transition-[scale] duration-150 ease-out hover:*:data-go:bg-white active:scale-98.5"
  >
    <span className="grid w-36 flex-none place-items-center text-text-soft">
      {isInstalling ? (
        <i className="size-14 animate-updating rounded-half border-1.5 border-fill-strong border-t-text" />
      ) : (
        <DownloadIcon />
      )}
    </span>
    <span className="min-w-0 flex-1 truncate">{isInstalling ? 'Updating Brok…' : `Brok ${version}`}</span>
    {!isInstalling && (
      <span
        data-go=""
        className="grid h-28 flex-none place-items-center rounded-full bg-text px-12 text-detail leading-20 text-page transition-colors duration-120 ease-[ease]"
      >
        Update
      </span>
    )}
  </button>
);

const DownloadIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="size-18"
  >
    <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
  </svg>
);
