import type { Menu } from './entries.tsx';
import { copy } from './entries.tsx';

type TextBox = HTMLTextAreaElement | HTMLInputElement;

export const textBoxAt = (target: Element) =>
  target.closest<TextBox>('textarea, input[type=text], input:not([type])');

export function textBoxMenu(box: TextBox): Menu {
  const start = box.selectionStart ?? 0;
  const end = box.selectionEnd ?? 0;
  const picked = box.value.slice(start, end);
  function edit(command: 'insertText' | 'delete', words?: string) {
    box.focus();
    box.setSelectionRange(start, end);
    document.execCommand(command, false, words);
  }
  return {
    title: 'Your words',
    items: [
      {
        ...{ label: 'Cut', icon: 'cut', hint: '⌘X', off: !picked },
        async run() {
          await navigator.clipboard.writeText(picked);
          edit('delete');
        },
      },
      { ...copy(picked), hint: '⌘C', off: !picked },
      {
        ...{ label: 'Paste', icon: 'paste', hint: '⌘V' },
        run: async () => edit('insertText', await navigator.clipboard.readText()),
      },
      {
        ...{ label: 'Select everything', icon: 'tick', hint: '⌘A', off: !box.value },
        run() {
          box.focus();
          box.select();
        },
      },
    ],
  };
}
