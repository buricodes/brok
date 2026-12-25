import { now, rid } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import { isKnown, listLogins, onlyBots, removeLogin, saveLogins, savePassword } from './repository.ts';
import { siteOf } from './sites.ts';
import type { SavedLogin } from './types.ts';

export interface GivenLogin {
  site?: unknown;
  user?: unknown;
  pass?: unknown;
  bots?: string[];
}

const LONGEST_USER = 320;
const LONGEST_PASSWORD = 1000;
const TRIES_WITHOUT_ASKING = 2;
const BRANDS: Record<string, string> = {
  github: 'GitHub',
  gitlab: 'GitLab',
  paypal: 'PayPal',
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
  ebay: 'eBay',
  x: 'X',
  openai: 'OpenAI',
};
const refusals = new Map<string, number>();

const announceChange = () => Transcript.emitStateChanged('', ['signins']);

export const noteRefusal = (id: string) => refusals.set(id, (refusals.get(id) || 0) + 1);
export const forgetRefusals = (id: string) => refusals.delete(id);
export const mayTypeUnasked = ({ id, ask, bots }: SavedLogin, botId: string) =>
  !ask && bots.includes(botId) && (refusals.get(id) || 0) < TRIES_WITHOUT_ASKING;

export function nameOfSite(site: string) {
  const name = site.split('.')[0]!.replace(/[-_]+/g, ' ');
  return BRANDS[name] || name.charAt(0).toUpperCase() + name.slice(1);
}

export function getLogin(id: string) {
  const login = listLogins().find(each => each.id === id);
  if (!login) throw new Error('That login is not here any more.');
  return login;
}
export const loginsFor = (site: string) =>
  listLogins()
    .filter(login => login.site === site)
    .sort((one, other) => (other.usedAt || 0) - (one.usedAt || 0));
export const loginsOf = (botId: string) => listLogins().filter(({ bots }) => bots.includes(botId));

export const state = () => ({
  logins: listLogins()
    .map(({ id, site, name, user, bots, ask, at, usedAt = 0 }) => ({
      id,
      site,
      name,
      user,
      bots: bots.filter(isKnown),
      ask,
      at,
      usedAt,
    }))
    .sort((one, other) => one.name.localeCompare(other.name) || one.user.localeCompare(other.user)),
});

function checkLogin({ user: givenUser, pass: givenPass }: GivenLogin) {
  const user = String(givenUser || '').trim();
  const pass = String(givenPass || '');
  if (!user) throw new Error('Enter the name or email you sign in with.');
  if (!pass) throw new Error('Enter the password.');
  if (user.length > LONGEST_USER || pass.length > LONGEST_PASSWORD || /[\r\n\0]/.test(user + pass))
    throw new Error('That does not look like a name and password.');
  return { user, pass };
}

export function add(given: GivenLogin) {
  const site = siteOf(String(given.site || ''));
  const { user, pass } = checkLogin(given);
  if (!site) throw new Error('Enter the website, such as example.com.');
  const known = listLogins().find(
    login => login.site === site && login.user.toLowerCase() === user.toLowerCase(),
  );
  const id = known?.id || rid('log_');
  savePassword(id, pass);
  if (known) known.bots = onlyBots([...known.bots, ...(given.bots || [])]);
  else
    listLogins().push({
      id,
      site,
      name: nameOfSite(site),
      user,
      bots: onlyBots(given.bots),
      ask: true,
      at: now(),
    });
  saveLogins();
  announceChange();
  return getLogin(id);
}

export function remove(id: string) {
  removeLogin(getLogin(id));
  announceChange();
}

export function change(login: SavedLogin, changes: Partial<SavedLogin>) {
  Object.assign(login, changes);
  saveLogins();
  announceChange();
}

export function changePassword(id: string, given: unknown) {
  const login = getLogin(id);
  const { pass } = checkLogin({ user: login.user, pass: given });
  savePassword(login.id, pass);
  forgetRefusals(login.id);
  announceChange();
}

export function forgetBot(botId: string) {
  for (const login of listLogins()) login.bots = login.bots.filter(bot => bot !== botId);
  saveLogins();
}
