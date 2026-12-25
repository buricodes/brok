export const OFF_LIMITS: ReadonlySet<string | undefined> = new Set([
  'com.apple.keychainaccess',
  'com.apple.Passwords',
  'com.1password.1password',
  'com.agilebits.onepassword7',
  'com.bitwarden.desktop',
  'com.dashlane.dashlanephonefinal',
  'com.lastpass.LastPass',
  'com.apple.SecurityAgent',
  'com.apple.LocalAuthentication.UIAgent',
]);
export const CHANGED = 'The screen changed before that step. Look at the new list.';
export const BUSY =
  'The user clicked or typed during this step, so it may not be finished. Look again before going on.';
export const NEVER_PAUSED =
  'The user kept working, and this step needs the app in front for a moment. Find a way that works in the background, or finish and say what is left.';
