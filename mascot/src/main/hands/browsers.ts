import type { MacApp } from '../native/types.ts';

export interface Browser {
  name: string;
  bundleId: string;
  hasWindows?: boolean;
}

const BROWSERS: readonly Browser[] = [
  { name: 'Safari', bundleId: 'com.apple.Safari' },
  { name: 'Google Chrome', bundleId: 'com.google.Chrome', hasWindows: true },
  { name: 'Google Chrome Beta', bundleId: 'com.google.Chrome.beta', hasWindows: true },
  { name: 'Google Chrome Canary', bundleId: 'com.google.Chrome.canary', hasWindows: true },
  { name: 'Chromium', bundleId: 'org.chromium.Chromium', hasWindows: true },
  { name: 'Brave Browser', bundleId: 'com.brave.Browser', hasWindows: true },
  { name: 'Microsoft Edge', bundleId: 'com.microsoft.edgemac', hasWindows: true },
  { name: 'Firefox', bundleId: 'org.mozilla.firefox' },
  { name: 'Arc', bundleId: 'company.thebrowser.Browser' },
  { name: 'Dia', bundleId: 'company.thebrowser.dia' },
  { name: 'Vivaldi', bundleId: 'com.vivaldi.Vivaldi', hasWindows: true },
  { name: 'Opera', bundleId: 'com.operasoftware.Opera', hasWindows: true },
  { name: 'Zen', bundleId: 'app.zen-browser.zen' },
  { name: 'Orion', bundleId: 'com.kagi.kagimacOS' },
  { name: 'DuckDuckGo', bundleId: 'com.duckduckgo.macos.browser' },
];

export const isWebPage = (target: string) => /^https?:/i.test(target);

export function browserNamed(wanted: string) {
  const name = wanted.trim().toLowerCase();
  if (!name) return null;
  return (
    BROWSERS.find(browser => browser.name.toLowerCase() === name) ||
    BROWSERS.find(browser => browser.name.toLowerCase().includes(name)) ||
    null
  );
}

export const canHaveOwnWindow = (bundleId: string) =>
  BROWSERS.some(browser => browser.bundleId === bundleId && browser.hasWindows);

export const browserOf = (app: MacApp | null) =>
  BROWSERS.find(browser => browser.bundleId === app?.bundleId) || null;
