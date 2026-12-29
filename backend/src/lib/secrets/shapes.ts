import { hideKeyBlocks } from './keyBlocks.ts';

export const HIDDEN = '[hidden by Brok]';

const KEY_BLOCK_LINE =
  /(^|\s|[:"'>-])(?=[A-Za-z0-9+/]*[A-Z])(?=[A-Za-z0-9+/]*[g-z])(?=[A-Za-z0-9+/]*\d)(?:[A-Za-z0-9+/]{64}|[A-Za-z0-9+/]{70}|[A-Za-z0-9+/]{76})(?=\s*$)/gm;

export const TOKENS = new RegExp(
  [
    String.raw`sk-(?=[\w-]{0,200}\d)[\w-]{20,}`,
    String.raw`gh[pousr]_[A-Za-z0-9]{20,}`,
    String.raw`github_pat_\w{40,}`,
    String.raw`glpat-[\w-]{20,}`,
    String.raw`(?:AKIA|ASIA)[A-Z0-9]{16}(?![A-Za-z0-9])`,
    String.raw`AIza[\w-]{35}`,
    String.raw`GOCSPX-[\w-]{20,}`,
    String.raw`ya29\.[\w-]{20,}`,
    String.raw`xox[abeoprs]-[\w-]{10,}`,
    String.raw`xapp-\d-[\w-]{20,}`,
    String.raw`(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}`,
    String.raw`whsec_[A-Za-z0-9+/=]{20,}`,
    String.raw`npm_[A-Za-z0-9]{36}`,
    String.raw`pypi-[\w-]{50,}`,
    String.raw`hf_[A-Za-z0-9]{30,}`,
    String.raw`gsk_[A-Za-z0-9]{40,}`,
    String.raw`xai-[A-Za-z0-9]{40,}`,
    String.raw`r8_[A-Za-z0-9]{30,}`,
    String.raw`pplx-[A-Za-z0-9]{40,}`,
    String.raw`tvly-[\w-]{20,}`,
    String.raw`do[opr]_v1_[0-9a-f]{40,}`,
    String.raw`SG\.[\w-]{16,}\.[\w-]{30,}`,
    String.raw`sbp_[0-9a-f]{40}`,
    String.raw`ntn_[A-Za-z0-9]{40,}`,
    String.raw`lin_(?:api|oauth)_[A-Za-z0-9]{30,}`,
    String.raw`fig[dour]_[\w-]{30,}`,
    String.raw`napi_[a-z0-9]{40,}`,
    String.raw`\d{8,10}:AA[\w-]{33}`,
    String.raw`AGE-SECRET-KEY-1[A-Z0-9]{50,}`,
    String.raw`eyJ[\w-]{8,2000}\.eyJ[\w-]{8,}\.[\w-]{16,}`,
  ]
    .map(shape => `(?<![A-Za-z0-9])${shape}`)
    .join('|'),
  'g',
);

const SLACK_HOOK = /(hooks\.slack\.com\/(?:services|workflows)\/)[\w/]{20,}/g;
const IN_ADDRESS = /(\b[a-z][a-z0-9+.-]{0,20}:\/\/[^\s:/@"'<>]{0,200}:)([^\s/@"'<>]{3,500})(?=@)/gi;
const IN_HEADER = /(\bauthorization["']?\s*[:=]\s*["']?(?:bearer|basic|token)\s+)([\w.+/=~-]{12,})/gi;
const SETTING =
  /((?<![\w$])[A-Z][A-Z0-9_]*\s?=\s?)(?:(\\?["'])((?:(?!\2)[^\n]){6,})\2|([^\s"'`,;)|&\\]{6,}))/g;
const IN_QUOTES =
  /((?<![\w-])((?:[Aa][Pp][Ii] )?[\w-]{1,80})(?:\\?["'])?\s*[:=]\s*(\\?["']))((?:(?!\3)[^"'\s]){8,})(?=\3)/g;
const WITHOUT_QUOTES =
  /(^[^\S\n]*(?:\d+[\t:→][^\S\n]*)?(?:- )?[/\w.:@-]{0,400}?([\w-]{1,80})[^\S\n]*[:=][^\S\n]*)([^\s"'`;(){}<>,\\]{12,4000})[^\S\n]*$/gm;

const SECRET_NAME =
  /(?:^|[_-])(?:api_?key|key|token|secret|password|passwd|pwd|pass|credentials?|auth|authtoken|dsn|salt|private)s?(?:$|[_-])/;
const NOT_A_SECRET_NAME =
  /(?:^|[_-])(?:public|page|next|prev|previous|cursor|continuation|sync|max|min|count|limit|path|file|url|uri|id|name|type)s?(?:$|[_-])/;
const PLAIN_VALUE =
  /^(?:[$<{[(*]|your|xxx|change|example|placeholder|process\.|import\.|env\.|null$|true$|false$|undefined$|none$|https?:|[./~]|-?[\d.,]+$)/i;

const IN_ONE_PIECE = /^[^\s()[\]]+$/;

const inWords = (name: string) =>
  name
    .replace(/([a-z\d])([A-Z])/g, '$1_$2')
    .replaceAll(' ', '_')
    .toLowerCase();
export const namesSecret = (name: string) => {
  const words = inWords(name);
  return SECRET_NAME.test(words) && !NOT_A_SECRET_NAME.test(words);
};
export const isPlain = (value: string) => PLAIN_VALUE.test(value);
const looksMade = (value: string) => /\d/.test(value) && /[A-Za-z]/.test(value);
const nameIn = (start: string) => start.replace(/\s?=\s?$/, '');

type Cover = (value: string) => string;
const withHidden: Cover = () => HIDDEN;

const JUST_KEY = /^keys?$/i;
const LONG_AND_RANDOM = /^[\w+/=-]{20,}$/;

const isNamedSecret = (name: string, value: string) =>
  namesSecret(name) &&
  (!JUST_KEY.test(name) || LONG_AND_RANDOM.test(value)) &&
  !isPlain(value) &&
  looksMade(value);

function isSetSecret(start: string, value: string) {
  if (!namesSecret(nameIn(start)) || isPlain(value)) return false;
  return !/\s/.test(start) || (looksMade(value) && IN_ONE_PIECE.test(value));
}

const hideNamed = (text: string, cover: Cover) =>
  text
    .replace(SLACK_HOOK, (_all, start: string, value: string) => start + cover(value))
    .replace(IN_ADDRESS, (all, start: string, value: string) => (isPlain(value) ? all : start + cover(value)))
    .replace(IN_HEADER, (all, start: string, value: string) => (isPlain(value) ? all : start + cover(value)))
    .replace(SETTING, (all, start: string, quote = '', quoted?: string, bare?: string) => {
      const value = quoted ?? bare ?? '';
      return isSetSecret(start, value) ? start + quote + cover(value) + quote : all;
    })
    .replace(IN_QUOTES, (all, start: string, name: string, _quote: string, value: string) =>
      isNamedSecret(name, value) ? start + cover(value) : all,
    )
    .replace(WITHOUT_QUOTES, (all, start: string, name: string, value: string) =>
      isNamedSecret(name, value) ? start + cover(value) : all,
    );

export const hideShapes = (text: string) =>
  hideNamed(
    hideKeyBlocks(text, HIDDEN).replace(KEY_BLOCK_LINE, `$1${HIDDEN}`).replace(TOKENS, HIDDEN),
    withHidden,
  );

export function tokensIn(text: string) {
  const found = new Set(text.match(TOKENS) ?? []);
  hideNamed(text.replace(TOKENS, HIDDEN), value => {
    found.add(value);
    return HIDDEN;
  });
  return [...found];
}
