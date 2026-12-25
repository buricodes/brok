import { tableAs, tableAsMarkup, type PlainTable, type TableForm } from './tableForms.ts';

const blobOf = (text: string, type: string) => new Blob([text], { type });

export async function copyTable(form: TableForm, table: PlainTable) {
  const text = tableAs(form, table);
  if (form !== 'sheet') return navigator.clipboard.writeText(text);
  await navigator.clipboard.write([
    new ClipboardItem({
      'text/plain': blobOf(text, 'text/plain'),
      'text/html': blobOf(tableAsMarkup(table), 'text/html'),
    }),
  ]);
}
