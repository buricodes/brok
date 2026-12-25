export interface SentThing {
  kind?: string;
  text?: string;
  link?: string;
  name?: string;
  words?: string;
  note?: string;
  from: { app?: string; title?: string; url?: string };
}

export interface SentFile {
  name?: string;
  file_path: string;
  size?: number;
  width?: number;
  height?: number;
  folder?: boolean;
  broken?: boolean;
  items?: number;
  words?: number;
}
