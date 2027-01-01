export interface PageNode {
  role: string;
  kind?: string;
  title?: string;
  about?: string;
  text?: string;
  level?: number;
  url?: string;
  open?: boolean;
  box?: [number, number, number, number];
  kids?: PageNode[];
}

export interface WholePage {
  app?: string;
  title?: string;
  url?: string;
  loaded?: boolean;
  cut?: boolean;
  root?: PageNode;
  error?: string;
}
