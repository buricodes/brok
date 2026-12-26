import type { MacApp } from '../native/types.ts';

interface Browser {
  name: string;
  bundleId: string;
}

const BROWSERS: readonly Browser[] = [
  { name: 'Safari', bundleId: 'com.apple.Safari' },
  { name: 'Google Chrome', bundleId: 'com.google.Chrome' },
  { name: 'Google Chrome Beta', bundleId: 'com.google.Chrome.beta' },
  { name: 'Google Chrome Canary', bundleId: 'com.google.Chrome.canary' },
  { name: 'Chromium', bundleId: 'org.chromium.Chromium' },
  { name: 'Brave Browser', bundleId: 'com.brave.Browser' },
  { name: 'Microsoft Edge', bundleId: 'com.microsoft.edgemac' },
  { name: 'Firefox', bundleId: 'org.mozilla.firefox' },
  { name: 'Arc', bundleId: 'company.thebrowser.Browser' },
  { name: 'Dia', bundleId: 'company.thebrowser.dia' },
  { name: 'Vivaldi', bundleId: 'com.vivaldi.Vivaldi' },
  { name: 'Opera', bundleId: 'com.operasoftware.Opera' },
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

export const browserOf = (app: MacApp | null) =>
  BROWSERS.find(browser => browser.bundleId === app?.bundleId) || null;
