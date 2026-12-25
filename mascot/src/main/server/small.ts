import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';
import { answerJson, readText } from '../lib/http.ts';
import { messageOf } from '../lib/log.ts';
import { trayChanged } from '../lib/trayChanges.ts';
import { wait } from '../lib/wait.ts';
import { askMacLater } from '../native/index.ts';
import { notchWindow, tellNotch, tellSounds } from '../notch/index.ts';
import { takePrefs } from '../prefs/index.ts';

const UNFOLD_MS = 700;
const NOTCH_END =
  '(() => { const r = document.getElementById("notch").getBoundingClientRect(); return [r.left + r.width / 2, r.bottom]; })()';

const soundSchema = z.record(z.string(), z.unknown());
const endSchema = z.tuple([z.number(), z.number()]);

async function askSound(text: string) {
  try {
    const asked = soundSchema.parse(JSON.parse(text || '{}'));
    return await askMacLater('name' in asked ? 'soundLevel' : 'sound', asked);
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export const serveSound = async (_url: URL, request: IncomingMessage, response: ServerResponse) =>
  answerJson(response, await askSound(await readText(request)));

export async function servePrefs(_url: URL, request: IncomingMessage, response: ServerResponse) {
  const text = await readText(request);
  try {
    takePrefs(JSON.parse(text));
    tellSounds();
    trayChanged();
  } catch {}
  answerJson(response, { ok: true });
}

async function notchEnd() {
  const notch = notchWindow();
  if (!notch) return {};
  const { x, y } = notch.getBounds();
  const found = await notch.webContents.executeJavaScript(NOTCH_END).catch(() => null);
  const { data } = endSchema.safeParse(found);
  return data ? { x: x + data[0], y: y + data[1] } : {};
}

export async function serveTour({ searchParams }: URL, _request: unknown, response: ServerResponse) {
  const isOn = searchParams.get('on') === '1';
  tellNotch('tour', isOn);
  if (!isOn || !notchWindow()) return answerJson(response, {});
  await wait(UNFOLD_MS);
  answerJson(response, await notchEnd());
}
