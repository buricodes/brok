import net from 'node:net';
import { BROK_PORT } from '../brok/index.ts';
import { wait } from '../lib/wait.ts';

const CONNECT_MS = 800;
const TRY_EVERY_MS = 200;

export const isPortOpen = () =>
  new Promise<boolean>(resolve => {
    const socket = net.connect(BROK_PORT, '127.0.0.1');
    const done = (isOpen: boolean) => {
      socket.destroy();
      resolve(isOpen);
    };
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
    socket.setTimeout(CONNECT_MS, () => done(false));
  });

export async function waitForPort(tries: number) {
  for (let tried = 0; tried < tries; tried++) {
    if (await isPortOpen()) return true;
    await wait(TRY_EVERY_MS);
  }
  return isPortOpen();
}
