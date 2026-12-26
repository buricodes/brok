import { cn } from '@/lib/cn.ts';
import { ComposerIcon, PlusIcon, StopIcon } from './ComposerIcon.tsx';

export const ROUND =
  'composer-button-motion grid size-28 flex-none place-items-center rounded-half enabled:active:scale-96 disabled:cursor-default';
export const FAINT = 'bg-fill-faint text-text-quiet hover:bg-fill hover:text-text';

interface AddButtonProps {
  isDictating: boolean;
  onPress: (anchor: Element) => void;
}

export function AddButton({ isDictating, onPress }: AddButtonProps) {
  const label = isDictating ? 'Cancel' : 'Add files';
  return (
    <button
      type="button"
      id="attach"
      title={label}
      aria-label={label}
      onClick={event => onPress(event.currentTarget)}
      className={cn(ROUND, FAINT)}
    >
      <PlusIcon className={cn('add-icon-motion size-16', isDictating && 'rotate-45')} />
    </button>
  );
}

interface ModelButtonProps {
  model: string;
  onPress: (anchor: Element) => void;
}

export const ModelButton = ({ model, onPress }: ModelButtonProps) =>
  model && (
    <button
      type="button"
      id="modelBtn"
      aria-label={`Model: ${model}. Change it`}
      onClick={event => {
        event.stopPropagation();
        onPress(event.currentTarget);
      }}
      className="inline-flex h-28 flex-none items-center gap-3 rounded-pill px-8 text-small leading-22 text-text-soft hover:bg-fill-faint hover:text-text"
    >
      <span>{model}</span>
      <ComposerIcon name="model" className="size-10" />
    </button>
  );

interface SendButtonProps {
  canSend: boolean;
  isStop: boolean;
  onPress: () => void;
}

export const SendButton = ({ canSend, isStop, onPress }: SendButtonProps) => (
  <button
    type="button"
    id="send"
    title={isStop ? 'Stop' : 'Send'}
    disabled={!isStop && !canSend}
    onClick={onPress}
    className={cn(ROUND, 'bg-send text-page enabled:hover:brightness-110 disabled:opacity-30')}
  >
    {isStop ? <StopIcon className="size-16" /> : <ComposerIcon name="send" className="size-16" />}
  </button>
);
