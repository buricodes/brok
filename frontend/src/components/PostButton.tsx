import { useState, type ComponentProps } from 'react';
import { useWindowActions } from '@/lib/windowActions.ts';

interface PostButtonProps extends Omit<ComponentProps<'button'>, 'onClick' | 'children' | 'disabled'> {
  rowId: string;
  words?: string;
}

export function PostButton({ rowId, words = '', ...rest }: PostButtonProps) {
  const { makePost } = useWindowActions();
  const [isMaking, setIsMaking] = useState(false);
  async function make() {
    setIsMaking(true);
    await makePost(rowId, words);
    setIsMaking(false);
  }
  return (
    <button type="button" disabled={isMaking} onClick={() => void make()} {...rest}>
      {isMaking ? 'Making a card' : 'Post on X'}
    </button>
  );
}
