export interface CardButton {
  label: string;
  send: string;
}

export interface CardItem {
  text: string;
  done?: boolean;
  do?: CardButton;
}

export interface Card {
  id?: string;
  title: string;
  text?: string;
  takeaway?: string;
  metrics?: { label: string; value: string; note: string }[];
  items?: CardItem[];
  actions?: CardButton[];
  bars?: { label: string; value: number }[];
  unit?: string;
  table?: { columns: string[]; rows: string[][] };
}

export interface CardInput {
  title?: unknown;
  text?: unknown;
  takeaway?: unknown;
  metrics?: unknown;
  items?: unknown;
  actions?: unknown;
  bars?: unknown;
  unit?: unknown;
  table?: { columns?: unknown; rows?: unknown } | null;
}

export interface CardChange {
  title?: unknown;
  text?: unknown;
  takeaway?: unknown;
  add?: unknown;
  remove?: unknown;
  tick?: unknown;
  untick?: unknown;
}
