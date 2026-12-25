import type { Watch } from '@shared/watches.ts';
import { AppLogo } from '@/components/AppLogo.tsx';

const SIZE = 16;

export function WatchKind({ watch }: { watch: Watch }) {
  if (watch.kind === 'app') return <AppLogo isPlain kind={watch.app} name={watch.where} size={SIZE} />;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-16 flex-none"
    >
      {watch.kind === 'email' ? (
        <>
          <rect x="3" y="5" width="18" height="14" rx="3" />
          <path d="m4 7.5 8 6 8-6" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
        </>
      )}
    </svg>
  );
}
