export interface ReadOrder {
  path: string;
  sig: string;
  wasNumber: boolean;
  withParts: boolean;
  wanted: string;
}

export interface PagePart {
  path: string;
  sig: string;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PageRead {
  url: string;
  title: string;
  password: boolean;
  found: boolean;
  text: string;
  sig?: string;
  part?: string;
  parts?: PagePart[];
}
