import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const MARK = /\[\[image:([^\]]+)\]\]/g;
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|heic|tiff?|bmp)$/i;
const SCREENS = path.join(os.homedir(), 'Brok/screens');
const TOKEN_FILE = path.join(os.homedir(), 'Library/Application Support/Brok/mascot.token');
const MASCOT = 'http://127.0.0.1:8798';

export const imageMarker = (file) => `[[image:${file}]]`;

export function splitImages(text) {
  const files = [...String(text).matchAll(MARK)].map((m) => m[1]).filter((f) => fs.existsSync(f));
  return { text: String(text).replace(MARK, '').trim(), files };
}

export function attachedImages(text) {
  const line = /Attached files: (.+)$/m.exec(String(text));
  return line ? line[1].split(', ').map((f) => f.trim()).filter((f) => IMAGE_EXT.test(f) && fs.existsSync(f)) : [];
}

export function imageData(file) {
  const out = path.join(os.tmpdir(), `brok-vision-${process.pid}-${Date.now()}.jpg`);
  try {
    execFileSync('/usr/bin/sips', ['-Z', '1568', '-s', 'format', 'jpeg', '-s', 'formatOptions', '80', file, '--out', out], { stdio: 'ignore' });
    return { mediaType: 'image/jpeg', data: fs.readFileSync(out).toString('base64') };
  } finally { fs.rmSync(out, { force: true }); }
}

export const anthropicImage = (file) => { const d = imageData(file); return { type: 'image', source: { type: 'base64', media_type: d.mediaType, data: d.data } }; };
export const openaiImage = (file) => { const d = imageData(file); return { type: 'image_url', image_url: { url: `data:${d.mediaType};base64,${d.data}` } }; };

const placeholder = { type: 'text', text: '[an image was shown here earlier]' };
const stripBlock = (b) => b?.type === 'image' || b?.type === 'image_url' ? placeholder
  : b?.type === 'tool_result' && Array.isArray(b.content) ? { ...b, content: b.content.map(stripBlock) } : b;
export function stripImages(history) {
  for (const m of history) if (Array.isArray(m.content)) m.content = m.content.map(stripBlock);
}

function prune() {
  const files = fs.readdirSync(SCREENS).filter((f) => f.endsWith('.jpg')).sort();
  for (const f of files.slice(0, Math.max(0, files.length - 30))) fs.rmSync(path.join(SCREENS, f), { force: true });
}

export async function captureScreen() {
  let token = '';
  try { token = fs.readFileSync(TOKEN_FILE, 'utf8').trim(); } catch {}
  if (!token) throw new Error('The Brok notch app is not running, so the screen cannot be captured.');
  const r = await fetch(`${MASCOT}/screen`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000) })
    .catch(() => { throw new Error('The Brok notch app is not running, so the screen cannot be captured.'); });
  if (r.status === 403) throw new Error('Screen Recording permission is needed. Ask the user to enable "Brok" in System Settings > Privacy & Security > Screen & System Audio Recording (the pane has been opened for them), then try again.');
  if (!r.ok) throw new Error(`Screen capture failed (${r.status}).`);
  fs.mkdirSync(SCREENS, { recursive: true });
  const file = path.join(SCREENS, `screen-${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  prune();
  return file;
}
