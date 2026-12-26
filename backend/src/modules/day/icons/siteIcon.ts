import fs from 'node:fs';
import { copyOf, profiles, query } from './browserData.ts';

const PNG_START = '89504e47';
const LARGEST_WIDTH = 64;
const RECENT_PAGES = 40;

const quoted = (text: string) => text.replace(/'/g, "''");

function titlesOf(site: string) {
  if (site === 'X') return "title LIKE '% / X'";
  const name = quoted(site);
  return `title LIKE '% - ${name}' OR title LIKE '% | ${name}' OR title LIKE '% · ${name}' OR title LIKE '% — ${name}' OR title = '${name}'`;
}

function hostIn(address: string) {
  try {
    return new URL(address).hostname;
  } catch {
    return '';
  }
}

function mostCommon(names: string[]) {
  const count = new Map<string, number>();
  for (const name of names) if (name) count.set(name, (count.get(name) || 0) + 1);
  return [...count].sort(([, one], [, other]) => other - one)[0]?.[0] || null;
}

async function hostOf(site: string, profile: string) {
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(site)) return site.toLowerCase();
  const history = copyOf(profile, 'History');
  if (!history) return null;
  const pages = await query(
    history,
    `SELECT url FROM urls WHERE ${titlesOf(site)} ORDER BY last_visit_time DESC LIMIT ${RECENT_PAGES}`,
  );
  return mostCommon(pages.map(([address]) => hostIn(address!)));
}

const pagesOf = (host: string) =>
  ['https://', 'http://', 'https://www.'].map(start => `m.page_url LIKE '${start}${host}/%'`).join(' OR ');

async function largestIcon(icons: string, host: string) {
  const name = quoted(host.replace(/[%_]/g, ''));
  const [largest] = await query(
    icons,
    `SELECT b.icon_id, b.width FROM icon_mapping m JOIN favicon_bitmaps b ON b.icon_id = m.icon_id WHERE (${pagesOf(name)}) AND b.width <= ${LARGEST_WIDTH} ORDER BY b.width DESC, b.last_updated DESC LIMIT 1`,
  );
  if (!largest) return null;
  const [id, width] = largest.map(Number);
  const [picture] = await query(
    icons,
    `SELECT hex(image_data) FROM favicon_bitmaps WHERE icon_id = ${id} AND width = ${width} LIMIT 1`,
  );
  return picture?.[0] ? Buffer.from(picture[0], 'hex') : null;
}

const isPng = (picture: Buffer) => picture.subarray(0, 4).toString('hex') === PNG_START;

async function iconIn(profile: string, site: string) {
  const host = await hostOf(site, profile);
  const icons = host && copyOf(profile, 'Favicons');
  return icons ? largestIcon(icons, host) : null;
}

export async function findSiteIcon(site: string, file: string) {
  for (const profile of profiles()) {
    const picture = await iconIn(profile, site);
    if (!picture || !isPng(picture)) continue;
    fs.writeFileSync(file, picture);
    return true;
  }
  return false;
}
