import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';

const OPEN_TO_BOTS = ['bots', 'uploads'];
const KEPT_BY_BOTS = /\/bots\/[^/]+\/\.(secrets\.env|mcp\.json)$/i;
const KEY_FILE =
  /(^|[\s/"'=:*])\.(env|secrets\.env)(?![\w-])(?!\.(example|sample|template|dist)\b)|(?<!\b(cert|ca|chain|fullchain|public|pub))\.pem\b/i;
const ENCODES = /\b(base64|base32|xxd|od|hexdump|uuencode|rev|gzip|bzip2|zstd|openssl)\b/;
const TAKES_APART =
  /\b(fold|split|tr|dd|substr)\b|\bcut\s([^;|&]*\s)?(-\w*[bc]|--(bytes|characters))|\b(head|tail)\s([^;|&]*\s)?(-\w*c|--bytes)|grep\s([^;|&]*\s)?(-\w*o|--only-matching)/;
const SECRETS_ANYWHERE = [
  /\bupdate-key\b|\.(p12|pfx|keychain-db)\b/i,
  /(?<!-i\s*["']?[~\w/.${}]*)\.ssh\/(?!config\b|known_hosts|authorized_keys|[\w.-]+\.pub\b)[\w.*?[{-]/i,
  /(^|[\s/"'=:])\.(gnupg|azure)\/|\.config\/gcloud\/|\.codex\/auth\.json|\.kube\/config\b|\.docker\/config\.json|\.(pgpass|pypirc)\b/i,
  /\bclaude-accounts\b|\.claude[\w.-]*\/\.credentials\.json|(^|\/)\.credentials\.json$/i,
  /\/Keychains\/|login\.keychain/i,
  /\bmeeting-audio\b|\bmeet_[a-z0-9]{8,}\.(json|m4a|wav|pcm)/i,
  /\.ssh\/id_[a-z0-9]+(?!\.pub)\b|\.aws\/credentials|\.netrc\b|\.git-credentials\b|\.config\/gh\/hosts\.yml/i,
  /\b(Login Data|Local State)\b|\bCookies\b.*(Chrome|Chromium|Brave|Arc|Edge)/i,
  /(Chrome|Chromium|Brave|Arc|Edge|Vivaldi)[^\n"]*\/Cookies\b|\bcookies\.sqlite\b|\bkey4\.db\b|Cookies\.binarycookies/i,
];

export const looksSecret = (written: string) => SECRETS_ANYWHERE.some(pattern => pattern.test(written));
export const namesKeyFile = (written: string) => KEY_FILE.test(written);
export const encodesKeyFile = (command: string) =>
  namesKeyFile(command) && (ENCODES.test(command) || TAKES_APART.test(command));

export function inPrivateData(file: string) {
  const data = Platform.DATA.toLowerCase();
  const asked = file.toLowerCase();
  if (asked === data) return true;
  if (!asked.startsWith(data + path.sep)) return false;
  return !OPEN_TO_BOTS.includes(asked.slice(data.length + 1).split(path.sep)[0]!);
}

const folderOf = (agentId: string) => path.join(Platform.DATA, 'bots', agentId);
export const keptByAnother = (agentId: string, file: string) =>
  KEPT_BY_BOTS.test(file) && !file.toLowerCase().startsWith(folderOf(agentId).toLowerCase() + path.sep);
const isSecretFile = (agentId: string, file: string) =>
  inPrivateData(file) || keptByAnother(agentId, file) || looksSecret(file);

function fullPath(agentId: string, given: string) {
  const fromHome = given.replace(/^file:\/\//i, '').replace(/^~(?=\/|$)/, os.homedir());
  return path.resolve(folderOf(agentId), fromHome);
}
function withoutLinks(file: string) {
  try {
    return fs.realpathSync(file);
  } catch {
    return file;
  }
}
const inUsualPlace = (file: string) => {
  const data = withoutLinks(Platform.DATA);
  return file === data || file.startsWith(data + path.sep)
    ? path.join(Platform.DATA, file.slice(data.length))
    : file;
};

export function pointsAtSecret(agentId: string, given: unknown) {
  if (typeof given !== 'string' || !given) return false;
  const file = fullPath(agentId, given);
  return isSecretFile(agentId, file) || isSecretFile(agentId, inUsualPlace(withoutLinks(file)));
}
