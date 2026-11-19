// ElevenLabs voice: read-aloud (TTS with per-character timings) and speech-to-text (Scribe).
import * as C from './config.mjs';

const API = 'https://api.elevenlabs.io';
const key = () => C.get().elevenLabsKey;
export const enabled = () => !!key();
const headers = k => ({ 'xi-api-key': k ?? key() });

async function call(pathname, init = {}, k) {
  const r = await fetch(API + pathname, { ...init, headers: { ...headers(k), ...(init.headers || {}) } });
  if (!r.ok) { const t = await r.text().catch(() => ''); throw new Error(`ElevenLabs ${r.status}: ${t.slice(0, 200)}`); }
  return r;
}

// Validate a key and describe the account (used by setup). Restricted keys may lack user_read or
// voices_read, so each part is optional; a 1-word speech test proves the key can talk.
export async function check(k) {
  const sub = await call('/v1/user/subscription', {}, k).then(r => r.json(), () => null);
  const voices = await call('/v1/voices', {}, k).then(r => r.json(), () => null).then(j => j?.voices ?? []);
  if (!sub && !voices.length) await call(`/v1/text-to-speech/${DEFAULT_VOICE}?output_format=mp3_22050_32`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'Hi', model_id: 'eleven_turbo_v2_5' }) }, k);
  return { tier: sub?.tier ?? null, used: sub?.character_count ?? null, limit: sub?.character_limit ?? null, restricted: !sub || !voices.length,
    voices: voices.map(v => ({ id: v.voice_id, name: v.name, category: v.category })) };
}
const DEFAULT_VOICE = 'JBFqnCBsd6RMkjVDRZzb';

export async function speak(text, voiceId) {
  const cfg = C.get();
  const voice = /^[A-Za-z0-9]{16,}$/.test(voiceId || '') ? voiceId : (cfg.elevenLabsVoiceId || DEFAULT_VOICE);
  const speed = Math.min(1.2, Math.max(0.7, Number(cfg.elevenLabsSpeed ?? 0.92)));
  const r = await call(`/v1/text-to-speech/${voice}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text, model_id: cfg.elevenLabsTtsModel || 'eleven_multilingual_v2',
      voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0, use_speaker_boost: true, speed } }),
  });
  const j = await r.json();
  const al = j.alignment ?? j.normalized_alignment;
  let charStartMs = [], charEndMs = [];
  if (al?.characters?.length === text.length) {
    charStartMs = al.character_start_times_seconds.map(s => Math.round(s * 1000));
    charEndMs = al.character_end_times_seconds.map(s => Math.round(s * 1000));
  }
  return { audio: Buffer.from(j.audio_base64, 'base64'), mimeType: 'audio/mpeg', charStartMs, charEndMs };
}

export async function realtimeToken() {
  if (!enabled()) return '';
  const j = await (await call('/v1/single-use-token/realtime_scribe', { method: 'POST' })).json();
  return j.token || '';
}

export async function transcribe(buf, mimeType, language) {
  const fd = new FormData();
  fd.append('model_id', C.get().elevenLabsSttModel || 'scribe_v1');
  fd.append('tag_audio_events', 'false');
  if (language && language !== 'auto') fd.append('language_code', language.split('-')[0]);
  fd.append('file', new Blob([buf], { type: mimeType || 'audio/wav' }), 'audio.' + ((mimeType || 'audio/wav').split('/')[1].split(';')[0] || 'wav'));
  const j = await (await call('/v1/speech-to-text', { method: 'POST', body: fd })).json();
  return String(j.text ?? '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
}
