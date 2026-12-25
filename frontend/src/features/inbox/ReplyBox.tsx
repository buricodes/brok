import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from '@/components/Icon.tsx';
import { sendToBot } from '@/lib/messageToBot.ts';
import { nameOf, type Entry } from './entries.ts';

export function ReplyBox({ entry }: { entry: Entry }) {
  const { botId, botName } = entry;
  const [text, setText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [note, setNote] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const reply = text.trim();
  const canSend = !!reply && !isSending;

  useLayoutEffect(() => {
    const box = field.current;
    if (!box || (!text && !box.style.height)) return;
    box.style.height = 'auto';
    box.style.height = `${box.scrollHeight}px`;
  }, [text]);

  async function send() {
    if (!canSend) return;
    setIsSending(true);
    const isSent = await sendToBot(botId, `About your inbox update "${nameOf(entry)}":\n\n${reply}`);
    setIsSending(false);
    if (isSent) setText('');
    setNote(
      isSent ? `Sent to ${botName}. The reply will be in their chat.` : 'That did not send. Try again.',
    );
  }
  function onKeyDown(event: KeyboardEvent) {
    event.stopPropagation();
    if (event.key !== 'Enter' || event.shiftKey) return;
    event.preventDefault();
    void send();
  }

  return (
    <>
      <div className="mt-22 flex items-end gap-8 rounded-panel border border-transparent bg-raised py-10 ps-14 pe-10 focus-within:border-fill">
        <textarea
          ref={field}
          rows={1}
          placeholder={`Reply to ${botName} about this…`}
          value={text}
          onChange={event => setText(event.target.value)}
          onKeyDown={onKeyDown}
          className="max-h-160 min-h-22 flex-1 resize-none border-0 bg-transparent px-0 py-6 leading-22 text-text outline-none placeholder:text-text-faint"
        />
        <button
          type="button"
          title="Send"
          disabled={!canSend}
          onClick={() => void send()}
          className="grid size-34 flex-none place-items-center rounded-half bg-text px-6 py-1 text-page disabled:cursor-default disabled:opacity-30"
        >
          <Icon name="send" className="size-16" />
        </button>
      </div>
      <div className="mt-8 min-h-16 text-label leading-20 text-text-faint">{note}</div>
    </>
  );
}
