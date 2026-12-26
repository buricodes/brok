import { cn } from '@/lib/cn.ts';

interface MicrophoneButtonProps {
  isListening: boolean;
  onPress: () => void;
}

export function MicrophoneButton({ isListening, onPress }: MicrophoneButtonProps) {
  return (
    <button
      type="button"
      aria-label={isListening ? 'Stop listening' : 'Say it out loud'}
      onClick={onPress}
      className={cn(
        'absolute top-0 right-0 grid size-44 place-items-center rounded-half welcome-press-motion active:scale-96',
        isListening
          ? 'bg-pink-soft text-page'
          : 'bg-microphone text-nav hover:bg-button-hover hover:text-brightest',
      )}
    >
      {isListening ? (
        <svg viewBox="0 0 14 14" aria-hidden="true" className="size-14">
          <rect width="14" height="14" rx="3" fill="currentColor" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="size-20"
        >
          <path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
        </svg>
      )}
    </button>
  );
}
