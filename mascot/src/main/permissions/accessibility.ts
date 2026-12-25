import { systemPreferences } from 'electron';
import { openSettings } from '../lib/openSettings.ts';

const PROMPT_FIRST_MS = 400;

export function askForAccessibility() {
  try {
    systemPreferences.isTrustedAccessibilityClient(true);
  } catch {}
  setTimeout(() => openSettings('Privacy_Accessibility'), PROMPT_FIRST_MS);
}
