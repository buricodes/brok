import { useLayoutEffect, useRef, type KeyboardEvent, type SubmitEvent } from 'react';
import { SoftButton } from '@/components/SoftButton.tsx';
import type { Picked } from './frameMessages.ts';

const WIDEST = 320;
const EDGE = 12;
const TIP_INSET = 20;

const between = (least: number, value: number, most: number) => Math.max(least, Math.min(most, value));

function placeNextTo({ x, y, h }: Picked['box'], form: HTMLElement, room: HTMLElement) {
  const { clientWidth, clientHeight } = room;
  const width = Math.min(WIDEST, clientWidth - 2 * EDGE);
  form.style.width = `${width}px`;
  const height = form.offsetHeight;
  const under = y + h + EDGE;
  const fitsUnder = under + height < clientHeight;
  const left = Math.max(EDGE, Math.min(clientWidth - width - EDGE, x));
  const above = Math.max(EDGE, Math.min(clientHeight - height - EDGE, y - height - EDGE));
  form.style.left = `${left}px`;
  form.style.top = `${fitsUnder ? under : above}px`;
  form.style.transformOrigin = `${between(0, x + TIP_INSET - left, width)}px ${fitsUnder ? 0 : 100}%`;
}

interface CommentFormProps {
  box: Picked['box'];
  onAdd: (words: string) => void;
  onCancel: () => void;
}

export function CommentForm({ box, onAdd, onCancel }: CommentFormProps) {
  const form = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const element = form.current;
    if (element?.parentElement) placeNextTo(box, element, element.parentElement);
    field.current?.focus({ preventScroll: true });
  }, [box]);

  function add(event: SubmitEvent) {
    event.preventDefault();
    const words = field.current?.value.trim();
    if (words) onAdd(words);
    else field.current?.focus();
  }
  function press(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      form.current?.requestSubmit();
    }
    if (event.key === 'Escape') {
      event.stopPropagation();
      onCancel();
    }
  }

  return (
    <form
      ref={form}
      onSubmit={add}
      className="absolute z-4 rounded-panel bg-button p-8 shadow-comment motion-safe:animate-comment-in"
    >
      <textarea
        ref={field}
        rows={2}
        maxLength={600}
        aria-label="What should change here?"
        placeholder="What should change here?"
        onKeyDown={press}
        className="block field-sizing-content max-h-160 w-full resize-none border-0 bg-transparent px-8 py-6 text-text outline-none! placeholder:text-dim"
      />
      <div className="mt-4 flex justify-end gap-6">
        <SoftButton onClick={onCancel}>Cancel</SoftButton>
        <SoftButton type="submit" look="primary">
          Add
        </SoftButton>
      </div>
    </form>
  );
}
