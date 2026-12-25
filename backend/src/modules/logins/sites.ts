const ALLOWS_LOCAL = process.env.BROK_LOGIN_LOCAL === '1';
const SHARED_HOSTS = [
  'github.io',
  'gitlab.io',
  'vercel.app',
  'netlify.app',
  'pages.dev',
  'workers.dev',
  'web.app',
  'firebaseapp.com',
  'herokuapp.com',
  'blogspot.com',
  'wordpress.com',
  'myshopify.com',
  'cloudfront.net',
  'amazonaws.com',
  'azurewebsites.net',
  'windows.net',
  'onrender.com',
  'fly.dev',
  'glitch.me',
  'repl.co',
  'replit.app',
  'surge.sh',
  'ngrok.io',
  'ngrok.app',
  'ngrok-free.app',
  'trycloudflare.com',
  'weebly.com',
  'wixsite.com',
  'webflow.io',
  'notion.site',
  'carrd.co',
  'square.site',
  'googleusercontent.com',
  'appspot.com',
  'run.app',
  'r2.dev',
  'translate.goog',
  'framer.app',
  'framer.website',
  'lovable.app',
  'streamlit.app',
  'hf.space',
];
const SECOND_LEVEL =
  /^(co|com|org|net|gov|gob|gouv|ac|edu|or|ne|go|gv|mil|sch|ltd|plc|me|nhs|police|id|in|info|web|nom|art|asn|blog|firm|gen|ind|res)$/;
const REGISTRIES = /^(co|com|org|net|gov|ac|edu)$/;

function readAddress(given: string) {
  try {
    return new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(given) ? given : `https://${String(given).trim()}`);
  } catch {
    return null;
  }
}

function isRegistry(parts: string[]) {
  const [name, country] = parts;
  return parts.length === 2 && country!.length === 2 && REGISTRIES.test(name!);
}

export function siteOf(given: string) {
  const address = readAddress(given);
  if (!address) return '';
  const { protocol, hostname } = address;
  if (protocol !== 'https:' && !(ALLOWS_LOCAL && protocol === 'http:')) return '';
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (/^(localhost|[\d.]+|\[.*\])$/.test(host)) return ALLOWS_LOCAL ? host : '';
  const parts = host.split('.');
  if (parts.length < 2 || parts.some(part => !part)) return '';
  if (SHARED_HOSTS.includes(host)) return '';
  if (SHARED_HOSTS.some(shared => host.endsWith('.' + shared))) return host;
  if (isRegistry(parts)) return '';
  const hasSecondLevel = parts.length > 2 && parts.at(-1)!.length === 2 && SECOND_LEVEL.test(parts.at(-2)!);
  return parts.slice(hasSecondLevel ? -3 : -2).join('.');
}
