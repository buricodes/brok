import type { TableForm } from '@/lib/tables/tableForms.ts';

const CHOICES: [TableForm, string][] = [
  ['message', 'For a message or Slack'],
  ['sheet', 'For a spreadsheet'],
  ['markdown', 'As Markdown'],
];

export function TableMenu({ onPick }: { onPick: (form: TableForm) => void }) {
  return CHOICES.map(([form, words]) => (
    <button
      key={form}
      type="button"
      onClick={() => onPick(form)}
      className="flex w-full items-center gap-10 rounded-button px-10 py-7 text-start text-control leading-22 transition-colors duration-100 ease-[ease] hover:bg-fill"
    >
      {words}
    </button>
  ));
}
