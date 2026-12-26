import { execFile } from 'node:child_process';
import fs from 'node:fs';
import * as Box from '../computers/index.ts';
import { FilmStopped } from './words.ts';
import type { Computer } from './types.ts';

interface Finished {
  ok: boolean;
  out: string;
  err: string;
}

const TEST_PORT = Number(process.env.BROK_FILM_PORT) || 0;
const NO_COMPUTER =
  'Filming needs your own computer, and that needs Docker, which is not running or not set up. Tell the user in one short sentence that there is no film because Docker is off. Do not try another way.';
const UPDATING =
  'The Bot computers are being updated so they can film. This takes a few minutes and happens once. Tell the user the film comes later, carry on, and call film_demo again in about five minutes.';

const run = (program: string, args: string[], ms: number) =>
  new Promise<Finished>(resolve =>
    execFile(program, args, { timeout: ms }, (error, out, err) =>
      resolve({ ok: !error, out: String(out), err: String(err) }),
    ),
  );

const testComputer = (): Computer => ({
  port: TEST_PORT,
  hold() {},
  isListening: async () => true,
  openTunnel: async () => () => {},
  async encode(folder, args, output) {
    const done = await run('ffmpeg', [...args(folder), output], 60_000);
    if (!done.ok) throw new Error(done.err.slice(-300));
  },
});

async function wake(agentId: string): Promise<{ cdp: number }> {
  const ports = await Box.ensure(agentId);
  if (!ports?.cdp) throw new FilmStopped('Docker is not running', NO_COMPUTER);
  const canFilm = async () => ((await Box.exec(agentId, ['which', 'ffmpeg'])) as Finished).ok;
  if (await canFilm()) return ports as { cdp: number };
  if (!(await Box.imageCan('film'))) {
    Box.buildImage();
    throw new FilmStopped('The Bot computers are being updated', UPDATING);
  }
  const fresh = await Box.restart(agentId);
  if (!fresh?.cdp || !(await canFilm())) throw new FilmStopped('Docker is not running', NO_COMPUTER);
  return fresh as { cdp: number };
}

export async function computerFor(agentId: string): Promise<Computer> {
  if (TEST_PORT) return testComputer();
  const { cdp } = await wake(agentId);
  const bash = (script: string, ...args: (string | number)[]) =>
    Box.exec(agentId, ['bash', '-c', script, 'film', ...args.map(String)]) as Promise<Finished>;
  return {
    port: cdp,
    hold: () => Box.hold(agentId),
    isListening: async port => (await bash('exec 3<>/dev/tcp/127.0.0.1/$1', port)).ok,
    async openTunnel(port) {
      const started = await bash(
        'socat TCP-LISTEN:$1,bind=127.0.0.1,fork,reuseaddr TCP:host.docker.internal:$1 >/dev/null 2>&1 & echo $!',
        port,
      );
      const pid = Number(started.out.trim());
      if (!pid) throw new Error('The way from your computer to this address could not be opened.');
      return () => bash('kill $1', pid);
    },
    async encode(folder, args, output) {
      const inside = `/tmp/brok-film-${Date.now()}`;
      const made = `${inside}.mp4`;
      fs.chmodSync(folder, 0o755);
      try {
        const copied = (await Box.copyIn(agentId, folder, inside)) as Finished;
        if (!copied.ok) throw new Error(copied.err.slice(-300));
        const done = (await Box.exec(agentId, ['ffmpeg', ...args(inside), made], {
          ms: 240_000,
        })) as Finished;
        if (!done.ok) throw new Error(done.err.slice(-300));
        const back = (await Box.copyOut(agentId, made, output)) as Finished;
        if (!back.ok) throw new Error(back.err.slice(-300));
      } finally {
        await Box.exec(agentId, ['rm', '-rf', inside, made], { root: true });
      }
    },
  };
}
