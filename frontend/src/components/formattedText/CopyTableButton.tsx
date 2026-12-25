import type { MouseEvent } from 'react';
import { wordsOf } from '@/lib/saving.ts';
import { copyTable } from '@/lib/tables/copyTable.ts';
import type { PlainTable, TableForm } from '@/lib/tables/tableForms.ts';
import { useWindowActions } from '@/lib/windowActions.ts';
import { SmallButton } from './SmallButton.tsx';
import { TableMenu } from './TableMenu.tsx';
import { useToldWords } from './useToldWords.ts';

const DONE: Record<TableForm, string> = {
  message: 'Copied, ready to paste in a message',
  sheet: 'Copied, ready for a spreadsheet',
  markdown: 'Copied as Markdown',
};

export function CopyTableButton({ readTable }: { readTable: () => PlainTable }) {
  const { note, toggleMenu, closeMenu } = useWindowActions();
  const { tell, marks } = useToldWords('Copy table');

  async function copy(form: TableForm) {
    closeMenu();
    try {
      await copyTable(form, readTable());
      tell(DONE[form]);
    } catch (problem) {
      note(wordsOf(problem) || 'That did not work');
    }
  }
  function open(event: MouseEvent<HTMLButtonElement>) {
    toggleMenu(event.currentTarget, <TableMenu onPick={form => void copy(form)} />);
  }

  return <SmallButton aria-haspopup="menu" onClick={open} className="mt-4 -ml-9" {...marks} />;
}
