import type { ChatRow } from '@shared/chat.ts';

export interface LoadedRows {
  rows: ChatRow[];
  more: boolean;
}

export function joinRows(shown: LoadedRows, fresh: LoadedRows): LoadedRows {
  const start = shown.rows.findIndex(({ id }) => id === fresh.rows[0]?.id);
  if (start < 1) return fresh;
  return { rows: [...shown.rows.slice(0, start), ...fresh.rows], more: shown.more };
}
