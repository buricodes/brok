export function toPcm16(channels: Float32Array[]) {
  const [first] = channels;
  if (!first) return new ArrayBuffer(0);
  const out = new Int16Array(first.length * channels.length);
  let place = 0;
  for (let at = 0; at < first.length; at++)
    for (const channel of channels) {
      const value = Math.max(-1, Math.min(1, channel[at] ?? 0));
      out[place++] = value < 0 ? value * 0x8000 : value * 0x7fff;
    }
  return out.buffer;
}

export function peakOf(samples: Float32Array) {
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  return peak;
}

export function toBase64(buffer: ArrayBuffer) {
  const PIECE = 8192;
  const bytes = new Uint8Array(buffer);
  let letters = '';
  for (let at = 0; at < bytes.length; at += PIECE)
    letters += String.fromCharCode(...bytes.subarray(at, at + PIECE));
  return btoa(letters);
}
