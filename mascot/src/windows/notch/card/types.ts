export interface CardButton {
  label: string;
  send: string;
}
export interface CardItem {
  text: string;
  done?: boolean;
  do?: CardButton;
}
export interface CardTable {
  columns: string[];
  rows: (string | number)[][];
}
export interface CardNews {
  id?: string;
  title: string;
  text?: string;
  takeaway?: string;
  metrics?: { label: string; value: string; note?: string }[];
  items?: CardItem[];
  actions?: CardButton[];
  bars?: { label: string; value: number }[];
  unit?: string;
  table?: CardTable;
}
export interface ShownItem extends CardItem {
  isSent?: boolean;
  isNew?: boolean;
}
export interface TableOrder {
  column: number;
  direction: 1 | -1;
}
export interface ShownCard extends CardNews {
  items?: ShownItem[];
  at: number;
  isOpen: boolean;
  order?: TableOrder;
  sentAction?: number;
  kept?: 'copy' | 'save' | null;
}
