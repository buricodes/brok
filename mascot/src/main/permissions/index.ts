import fs from 'node:fs';
import type { ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { systemPreferences } from 'electron';
import { openSettings } from '../lib/openSettings.ts';
import { askMac, macHelper } from '../native/index.ts';
import { answerJson } from '../lib/http.ts';

const PANES = new Map([
  ['accessibility', 'Privacy_Accessibility'],
  ['screen', 'Privacy_ScreenCapture'],
  ['microphone', 'Privacy_Microphone'],
  ['disk', 'Privacy_AllFiles'],
  ['calendar', 'Privacy_Calendars'],
  ['reminders', 'Privacy_Reminders'],
  ['contacts', 'Privacy_Contacts'],
  ['automation', 'Privacy_Automation'],
]);
const ASKED_BY_HELPER = ['calendar', 'reminders', 'contacts'] as const;

function attempt(read: () => string) {
  try {
    return read();
  } catch {
    return 'unknown';
  }
}

const mediaStatus = (kind: 'screen' | 'microphone') =>
  attempt(() => systemPreferences.getMediaAccessStatus(kind));
const helperStatus = (kind: string) =>
  attempt(() => (macHelper ? askMac('access', { kind }).status : 'unknown'));

function diskStatus() {
  const file = path.join(os.homedir(), 'Library/Application Support/com.apple.TCC/TCC.db');
  try {
    fs.closeSync(fs.openSync(file, 'r'));
    return 'granted';
  } catch {
    return 'denied';
  }
}

const permissions = () => ({
  accessibility: systemPreferences.isTrustedAccessibilityClient(false) ? 'granted' : 'denied',
  screen: mediaStatus('screen'),
  microphone: mediaStatus('microphone'),
  disk: diskStatus(),
  calendar: helperStatus('calendar'),
  reminders: helperStatus('reminders'),
  contacts: helperStatus('contacts'),
});

async function askOrOpen(kind: string) {
  if (kind === 'microphone' && mediaStatus('microphone') === 'not-determined') {
    await systemPreferences.askForMediaAccess('microphone').catch(() => {});
    return;
  }
  const asked = ASKED_BY_HELPER.find(each => each === kind);
  if (asked && helperStatus(asked) === 'notDetermined') {
    attempt(() => String(askMac('request', { kind: asked }).ok));
    return;
  }
  const pane = PANES.get(kind);
  if (pane) openSettings(pane);
}

export const servePermissions = (_url: URL, _request: unknown, response: ServerResponse) =>
  answerJson(response, permissions());

export async function serveOpenPermission(url: URL, _request: unknown, response: ServerResponse) {
  await askOrOpen(url.searchParams.get('kind') || '');
  answerJson(response, { ok: true });
}

export { askForAccessibility } from './accessibility.ts';
