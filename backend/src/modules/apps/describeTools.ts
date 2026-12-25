import { namesFor } from './access.ts';
import { pickApp } from './pickApp.ts';
import { onlyReads, ruleOf, toolsOf } from './rules.ts';
import type { AppTool, ToolsRequest } from './types.ts';

const LONGEST_DESCRIPTION = 3000;
const LONGEST_INPUT = 8000;
const LONGEST_LINE = 160;
const LONGEST_LIST = 24000;

const describeInFull = ({ name, description, inputSchema }: AppTool) =>
  [
    name,
    String(description || '').slice(0, LONGEST_DESCRIPTION),
    `Input: ${JSON.stringify(inputSchema || {}).slice(0, LONGEST_INPUT)}`,
  ].join('\n');

function describeInShort(tool: AppTool, asksFirst: boolean) {
  const notes = `${onlyReads(tool) ? ' (only reads)' : ''}${asksFirst ? ' (asks the user first)' : ''}`;
  const about = String(tool.description || tool.title || '')
    .replace(/\s+/g, ' ')
    .slice(0, LONGEST_LINE);
  return `- ${tool.name}${notes}: ${about}`;
}

export async function describeTools(agentId: string, request: ToolsRequest) {
  if (!request.app)
    return namesFor(agentId).join(', ') || 'You have no apps yet. Ask for one with connect_app.';
  const app = pickApp(agentId, request.app);
  const tools = (await toolsOf(app)).filter(tool => ruleOf(app, agentId, tool) !== 'never');
  const wanted = ([] as unknown[]).concat(request.tools || []).map(String);
  if (wanted.length) {
    const found = tools.filter(({ name }) => wanted.includes(name));
    return found.map(describeInFull).join('\n\n') || 'No tool by that name.';
  }
  const lines = tools.map(tool => describeInShort(tool, ruleOf(app, agentId, tool) === 'ask'));
  return (
    `${app.name} can do ${tools.length} things. Call app_tools again with tools set to the names you need to see their input.\n` +
    lines.join('\n').slice(0, LONGEST_LIST)
  );
}
