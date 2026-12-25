import { blockedSites, saveAnswer, setBlockedSites } from './repository.ts';
import type { ToolInput } from '../types.ts';

const ADDRESS_FIELDS = ['url', 'link', 'href'];
const HOSTS_IN_COMMAND = /[\w-]+(?:\.[\w-]+)+/g;
const WHOLE_LINK = /^https?:\/\/\S+$/i;
const ADDRESSES_IN_SCRIPT = /https?:\/\/[^\s"'`\\)]+/g;

export function hostOf(address: unknown) {
  try {
    const { protocol, hostname } = new URL(String(address));
    return /^https?:$/.test(protocol) ? hostname.replace(/^www\./, '').toLowerCase() : '';
  } catch {
    return '';
  }
}

export const isBlocked = (host: string) =>
  !!host && blockedSites().some(site => host === site.host || host.endsWith('.' + site.host));
export const listBlocked = () => [...blockedSites()].sort((one, other) => other.at - one.at);

function linksIn(value: unknown): string[] {
  if (typeof value === 'string') return WHOLE_LINK.test(value.trim()) ? [value.trim()] : [];
  return value && typeof value === 'object' ? Object.values(value).flatMap(linksIn) : [];
}

function addressesIn(tool: string, input: ToolInput) {
  const tabs = (input.tabs || []) as ({ url?: unknown } | null)[];
  const addresses = ADDRESS_FIELDS.map(field => input[field])
    .concat(tabs.map?.(tab => tab?.url))
    .filter(address => typeof address === 'string');
  if (tool === 'Bash') addresses.push(...(String(input.command || '').match(HOSTS_IN_COMMAND) || []));
  if (tool.startsWith('mcp__')) addresses.push(...linksIn(input));
  if (/browser_(evaluate|run_code)/.test(tool))
    addresses.push(...(JSON.stringify(input).match(ADDRESSES_IN_SCRIPT) || []));
  return addresses;
}
const withProtocol = (address: string) => (/^[a-z]+:\/\//i.test(address) ? address : 'https://' + address);

export function blockedIn(tool: string, input: ToolInput = {}) {
  if (!blockedSites().length) return '';
  return (
    addressesIn(tool, input)
      .map(address => hostOf(withProtocol(address)))
      .find(isBlocked) || ''
  );
}

export function allow(host: string) {
  setBlockedSites(blockedSites().filter(site => site.host !== host));
  saveAnswer();
  return { sites: listBlocked() };
}
