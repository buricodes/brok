import { cn } from '@/lib/cn.ts';
import { useWindowActions, type LookKind } from '@/lib/windowActions.ts';

interface MediaButtonProps {
  kind: LookKind;
  address: string;
  name?: string;
  isAdding?: boolean;
  isLarge?: boolean;
  onBroken: () => void;
}

const FILLS = 'block size-full object-cover';

export function MediaButton({ kind, address, name = '', isAdding, isLarge, onBroken }: MediaButtonProps) {
  const { lookCloser } = useWindowActions();
  return (
    <button
      type="button"
      data-look={address}
      data-kind={kind}
      onClick={() => lookCloser(address, kind, name)}
      aria-label={`Open ${name}`}
      title={name}
      className={cn(
        'adding-motion block size-full cursor-zoom-in focus-visible:rounded-menu focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue',
        isAdding && 'opacity-30',
      )}
    >
      {kind === 'image' ? (
        <img src={address} alt="" draggable={false} onError={onBroken} className={FILLS} />
      ) : (
        <>
          <video
            src={`${address}#t=0.1`}
            muted
            playsInline
            preload="auto"
            onError={onBroken}
            className={FILLS}
          />
          {!isAdding && <PlayMark isLarge={isLarge} />}
        </>
      )}
    </button>
  );
}

const PlayMark = ({ isLarge }: { isLarge?: boolean }) => (
  <span
    className={cn(
      'absolute inset-0 m-auto grid place-items-center rounded-half bg-shade text-white',
      isLarge ? 'size-40' : 'size-26',
    )}
  >
    <svg viewBox="0 0 24 24" fill="currentColor" className={isLarge ? 'size-20' : 'size-14'}>
      <path d="M8.5 5.8v12.4a.8.8 0 0 0 1.2.7l9.6-6.2a.8.8 0 0 0 0-1.4L9.7 5.1a.8.8 0 0 0-1.2.7z" />
    </svg>
  </span>
);
