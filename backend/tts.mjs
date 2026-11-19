// Read-aloud: ElevenLabs only. Without a key, voice is simply unavailable (no robotic fallback).
import * as EL from './elevenlabs.mjs';

export class NotEntitled extends Error { constructor() { super('Voice is off: add an ElevenLabs API key in Brok setup.'); this.connectCode = 'permission_denied'; } }
export async function speak(text, voiceId) {
  if (!EL.enabled()) throw new NotEntitled();
  return EL.speak(text, voiceId);
}
