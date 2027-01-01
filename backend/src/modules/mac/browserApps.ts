const BROWSERS =
  /\b(chrome|chromium|brave|safari|firefox|edge|arc|vivaldi|opera|orion|zen|dia|comet|atlas)\b/i;

export const isBrowserApp = (name = '') => BROWSERS.test(name);
