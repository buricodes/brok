import * as Computers from '../../computers/index.ts';
import { CannotJoin, type CallComputer, type Ears } from './types.ts';

const TEST_PORT = Number(process.env.BROK_JOIN_PORT) || 0;
const ROOM = Computers.HEARING_ROOM;
const PIECE_MS = 100;
const PIECE_BYTES = 3200;

export const canGoIn = () => TEST_PORT > 0 || Computers.installed();
export const addressOf = (link: string) => process.env.BROK_JOIN_SITE || link;

function silentEars(): Ears {
  let timer: NodeJS.Timeout | undefined;
  return {
    onSound: listener => {
      timer = setInterval(() => listener(Buffer.alloc(PIECE_BYTES)), PIECE_MS);
    },
    close: () => clearInterval(timer),
  };
}

function ears(): Ears {
  const listening = Computers.listenIn(ROOM);
  let rest = Buffer.alloc(0);
  return {
    onSound: listener =>
      listening.stdout.on('data', (piece: Buffer) => {
        const all = Buffer.concat([rest, piece]);
        const whole = all.length - (all.length % 2);
        rest = all.subarray(whole);
        if (whole) listener(Buffer.from(all.subarray(0, whole)));
      }),
    close: () => listening.kill(),
  };
}

export async function prepareComputer() {
  if (TEST_PORT || !(await Computers.up()) || (await Computers.imageCan('hear'))) return;
  Computers.buildImage();
}

export async function computerForCalls(): Promise<CallComputer> {
  if (TEST_PORT) return { port: TEST_PORT, hold() {}, openEars: silentEars, rest: async () => {} };
  await Computers.rest(ROOM);
  const ports = await Computers.ensure(ROOM);
  if (!ports?.cdp) throw new CannotJoin('There was no computer free for Brok, or Docker is not running');
  if (!(await Computers.imageCan('hear'))) {
    Computers.buildImage();
    await Computers.rest(ROOM);
    throw new CannotJoin('Brok’s computer is being updated so it can listen. Try again in a few minutes');
  }
  return {
    port: ports.cdp,
    hold: () => Computers.hold(ROOM),
    openEars: ears,
    rest: () => Computers.rest(ROOM),
  };
}

export const leaveOldCall = async () => {
  if (!TEST_PORT) await Computers.rest(ROOM);
};
