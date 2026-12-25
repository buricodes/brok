const CLOCK = new URL('./set-clock.mjs', import.meta.url).href;

export const clockAt = time => ({ NODE_OPTIONS: `--import=${CLOCK}`, FAKE_NOW: String(time) });
