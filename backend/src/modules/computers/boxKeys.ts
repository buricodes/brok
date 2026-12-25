import { keyFor } from '../../lib/windowKey.ts';

const SCREEN_KEY_LENGTH = 8;
const nameAtPort = new Map<number, string>();

export const browserKey = (name: string) => keyFor(`browser of ${name}`);
export const screenKey = (name: string) => keyFor(`screen of ${name}`).slice(0, SCREEN_KEY_LENGTH);
export const notePort = (port: number, name: string) => void nameAtPort.set(port, name);

export function headersFor(port: number): Record<string, string> {
  const name = nameAtPort.get(port);
  return name ? { 'x-box-key': browserKey(name) } : {};
}

type Listening = new (address: string, options: { headers: Record<string, string> }) => WebSocket;
export const openSocket = (address: string, port: number) =>
  new (WebSocket as unknown as Listening)(address, { headers: headersFor(port) });
