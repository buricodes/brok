import { ipcRenderer } from 'electron';

type Hear = (...given: unknown[]) => void;

const asSent = (sent: unknown): unknown => sent;

export const on =
  (channel: string, read = asSent) =>
  (hear: Hear) =>
    ipcRenderer.on(channel, (_event, sent) => hear(read(sent)));

export const onEvent = (channel: string) => (hear: Hear) => ipcRenderer.on(channel, hear);
export const isTrue = (sent: unknown): unknown => !!sent;
export const words = (sent: unknown) => String(sent || '');
