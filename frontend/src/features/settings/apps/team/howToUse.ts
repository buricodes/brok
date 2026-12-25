import type { Plugins } from '@shared/plugins.ts';

export const howToUse = ({ onPath, cli, mcp, keys }: Plugins) =>
  `${onPath ? '# the brok command is ready in your terminal' : `alias brok='"${cli}"'`}
brok bots
brok ask Brok "Find three good papers on sleep"

# Claude Code, Claude Desktop or Cursor
claude mcp add brok-team -- "${mcp}"
{"mcpServers":{"brok-team":{"command":"${mcp}"}}}

# any script
curl -s http://127.0.0.1:${keys.port}/bots/Brok/messages -H "Authorization: Bearer $KEY" -d '{"text":"What is on today?"}'`;
