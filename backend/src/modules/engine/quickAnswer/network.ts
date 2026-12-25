import { execFile } from 'node:child_process';
import fs from 'node:fs';
import * as Platform from '../../../lib/platform.ts';

const NOT_THE_INTERNET = /^(lo|utun|awdl|llw|bridge|gif|stf|anpi|ap\d|docker|veth|br-|virbr|tailscale)/;
const HARDWARE_ADDRESS = /^[0-9a-f]{1,2}(:[0-9a-f]{1,2}){5}$/i;
const LEAST_BETWEEN_MS = 400;
const MOST_BETWEEN_MS = 20_000;

let last: { at: number; bytes: number } | null = null;

const total = (numbers: number[]) => numbers.reduce((sum, number) => sum + number, 0);

function bytesOnLinux() {
  try {
    const lines = fs.readFileSync('/proc/net/dev', 'utf8').split('\n').slice(2);
    const cards = lines
      .map(line => line.trim().split(/[:\s]+/))
      .filter(([name]) => name && !NOT_THE_INTERNET.test(name));
    return total(cards.map(([, bytes]) => Number(bytes) || 0));
  } catch {
    return null;
  }
}
function bytesInLine(line: string) {
  const parts = line.trim().split(/\s+/);
  if (!parts[2]?.startsWith('<Link#') || NOT_THE_INTERNET.test(parts[0]!)) return 0;
  return Number(parts[HARDWARE_ADDRESS.test(parts[3] || '') ? 6 : 5]) || 0;
}
const bytesOnMac = () =>
  new Promise<number | null>(resolve =>
    execFile('/usr/sbin/netstat', ['-ib'], { timeout: 3000 }, (error, list) =>
      resolve(error ? null : total(String(list).split('\n').map(bytesInLine))),
    ),
  );

export const bytesSoFar = async () => (Platform.MAC ? bytesOnMac() : bytesOnLinux());

export function bytesPerSecond(bytes: number | null) {
  if (bytes == null) return 0;
  const before = last;
  last = { at: Date.now(), bytes };
  const between = before ? last.at - before.at : 0;
  if (!before || between <= LEAST_BETWEEN_MS || between >= MOST_BETWEEN_MS) return 0;
  return Math.max(0, Math.round((bytes - before.bytes) / (between / 1000)));
}
