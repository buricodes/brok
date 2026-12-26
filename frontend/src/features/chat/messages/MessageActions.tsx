import { PostButton } from '@/components/PostButton.tsx';
import { cn } from '@/lib/cn.ts';
import { ChatIcon } from '../ChatIcon.tsx';
import { useChatTools } from '../chatTools.ts';
import { canPostWords } from './aboutX.ts';

interface MessageActionsProps {
  rowId: string;
  text: string;
  isRoom: boolean;
  isReading: boolean;
  isBackFromReacting: boolean;
  onReact: () => void;
}

const ACTION =
  'message-action-motion inline-flex h-28 cursor-pointer items-center gap-6 rounded-pill ps-8 pe-10 text-label leading-22 active:scale-97 hover:bg-fill hover:text-text *:[svg]:size-15 *:[svg]:flex-none';
const SHOWN_WHEN_NEEDED =
  'opacity-0 group-hover/message:opacity-100 group-focus-within/acts:opacity-100 pointer-coarse:opacity-100';

export function MessageActions({
  rowId,
  text,
  isRoom,
  isReading,
  isBackFromReacting,
  onReact,
}: MessageActionsProps) {
  const { toggleReading, reply } = useChatTools();
  const canPost = !isRoom && canPostWords(text);
  const look = cn(ACTION, isReading ? 'bg-fill text-text' : cn('text-text-quiet', SHOWN_WHEN_NEEDED));
  return (
    <div data-actions={isReading ? 'reading' : ''} className="group/acts ms-4 mt-2 h-28">
      {canPost && <PostButton rowId={rowId} className={cn(ACTION, 'text-text-quiet')} />}
      <button
        type="button"
        autoFocus={isBackFromReacting}
        onClick={onReact}
        aria-haspopup="true"
        className={look}
      >
        <ChatIcon name="react" />
        <span>React</span>
      </button>
      <button
        type="button"
        onClick={() => toggleReading(rowId)}
        aria-label={isReading ? 'Stop reading' : 'Read aloud'}
        className={look}
      >
        <ChatIcon name={isReading ? 'stop' : 'speak'} />
        <span>{isReading ? 'Stop reading' : 'Read aloud'}</span>
      </button>
      <button
        type="button"
        data-quote={rowId}
        onClick={() => reply(rowId)}
        aria-label="Reply to this message"
        className={look}
      >
        <ChatIcon name="reply" />
        <span>Reply</span>
      </button>
    </div>
  );
}
