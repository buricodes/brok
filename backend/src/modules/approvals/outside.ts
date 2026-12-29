import { forgetAgreed } from './sites.ts';

const readers = new Set<string>();

const FROM_OUTSIDE = /^(WebFetch|WebSearch|mcp__(browser|claude-in-chrome)__)/;

export const noteOutside = (agentId: string) => readers.add(agentId);
export function startClean(agentId: string) {
  readers.delete(agentId);
  forgetAgreed(agentId);
}
export const hasReadOutside = (agentId: string) => readers.has(agentId);
export function noteIfOutside(agentId: string, tool: string) {
  if (FROM_OUTSIDE.test(tool)) noteOutside(agentId);
}
