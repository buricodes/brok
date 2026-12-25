export interface PageNode {
  type: string;
  name: string;
  data: string;
  attribs: Record<string, string>;
  children: PageNode[];
  parent: PageNode | null;
}

export interface FoundPart {
  path: string;
  sig: string;
  text: string;
  tag: string;
}

export interface ReadLimits {
  mostBytes?: number;
  waitMs?: number;
}

export interface Received {
  status: number;
  type: string;
  wait: number;
  disposition: string;
  body: Buffer;
}
