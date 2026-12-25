import type { ReactNode } from 'react';
import type { PostClip } from '@shared/postCard.ts';
import { cn } from '@/lib/cn.ts';
import { PlayIcon, RemoveIcon } from '../shared/CardIcons.tsx';

const IS_MOVIE = /\.(mp4|mov)$/i;

export const pictureOf = ({ path, at }: PostClip) =>
  `/brok/app/look?path=${encodeURIComponent(path)}&v=${at}`;

interface ClipPictureProps {
  clip?: PostClip;
  isSmall?: boolean;
  isPlaying?: boolean;
  onPlay?: () => void;
  onRemove?: () => void;
}

export function ClipPicture({ clip, isSmall, isPlaying, onPlay, onRemove }: ClipPictureProps) {
  if (!clip) return null;
  return (
    <div
      key={clip.path}
      className={cn(
        'relative mt-12 aspect-16/9 max-w-full overflow-hidden rounded-row bg-clip-back',
        "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:outline-1 after:-outline-offset-1 after:outline-picture after:outline-solid after:content-['']",
        isSmall ? 'w-220' : 'w-300',
      )}
    >
      {isPlaying ? (
        <video
          src={`/brok/app/file?path=${encodeURIComponent(clip.path)}`}
          controls
          autoPlay
          playsInline
          className="block size-full object-contain"
        />
      ) : (
        <img
          src={pictureOf(clip)}
          alt={clip.name}
          className="block size-full animate-clip-swap object-cover"
        />
      )}
      {!isPlaying && onPlay && IS_MOVIE.test(clip.path) && (
        <OnClip label="Play the clip" onClick={onPlay} className="top-1/2 left-1/2 size-46 -translate-1/2">
          <PlayIcon />
        </OnClip>
      )}
      {onRemove && (
        <OnClip label="Remove the clip" onClick={onRemove} className="top-8 right-8 size-32">
          <RemoveIcon />
        </OnClip>
      )}
    </div>
  );
}

interface OnClipProps {
  label: string;
  onClick: () => void;
  className: string;
  children: ReactNode;
}

const OnClip = ({ label, onClick, className, children }: OnClipProps) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className={cn(
      'press-motion absolute grid place-items-center rounded-half bg-clip-button text-white hover:bg-black active:scale-94',
      className,
    )}
  >
    {children}
  </button>
);
