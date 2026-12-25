const LONGEST_LINK = 400;
const LONGEST_QUERY = 120;
const LONGEST_HOST = 80;
const RANDOM_LENGTH = 24;
const MAY_ACT =
  /(unsubscribe|confirm|verif|token|magic|reset|invit|log-?in|log-?out|sign-?(in|out|up)|auth|callback|delete|remove|approve|accept|activate|password|session|secret|key=|sig=|signature)/i;
const SEVERAL_WORDS = /[-_ ].*[-_ ].*[-_ ]/;

const looksRandom = (text: string) =>
  text.length >= RANDOM_LENGTH && /\d/.test(text) && /[a-z]/i.test(text) && !SEVERAL_WORDS.test(text);

function parsed(link: string) {
  try {
    const url = new URL(link);
    return { url, words: decodeURIComponent(url.pathname + url.search) };
  } catch {
    return null;
  }
}

const isPlainWebLink = (url: URL, link: string) =>
  /^https?:$/.test(url.protocol) && !url.username && !url.password && link.length <= LONGEST_LINK;

const mayCarrySecrets = (url: URL) =>
  url.search.length > LONGEST_QUERY ||
  /@/.test(url.search) ||
  url.hostname.split('.').some(looksRandom) ||
  url.hostname.length > LONGEST_HOST;

export function mayVisit(link: string) {
  const found = parsed(link);
  if (!found || !isPlainWebLink(found.url, link)) return false;
  if (MAY_ACT.test(found.words) || mayCarrySecrets(found.url)) return false;
  return !found.words.split(/[/?&=]/).some(looksRandom);
}
