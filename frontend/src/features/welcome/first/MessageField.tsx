import type { KeyboardEvent, Ref } from 'react';

interface MessageFieldProps {
  ref: Ref<HTMLInputElement>;
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
}

export function MessageField({ ref, value, onChange, onSend }: MessageFieldProps) {
  function press(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    event.preventDefault();
    onSend();
  }
  return (
    <div className="flex min-h-58 w-welcome-message items-center gap-10 rounded-message bg-raised py-7 ps-22 pe-7 text-start shadow-message focus-within:shadow-message-focus">
      <input
        ref={ref}
        data-first-stop
        aria-label="Message Brok"
        placeholder="Or say it in your own words"
        autoComplete="off"
        value={value}
        onChange={event => onChange(event.target.value)}
        onKeyDown={press}
        className="h-44 flex-1 border-0 bg-transparent text-welcome-big outline-none"
      />
      <button
        type="button"
        aria-label="Send to Brok"
        onClick={onSend}
        className="grid size-44 flex-none place-items-center rounded-composer bg-text text-page transition-[scale] duration-150 ease-out active:scale-94"
      >
        <svg
          viewBox="0 0 18 18"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="size-18"
        >
          <path d="M9 15V3M4 8l5-5 5 5" />
        </svg>
      </button>
    </div>
  );
}
