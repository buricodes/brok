export interface PopularServer {
  name: string;
  note: string;
  command?: string;
  keyFrom?: string;
  linkFrom?: string;
}

export const POPULAR: PopularServer[] = [
  {
    name: 'GitHub',
    note: 'Issues, pull requests and code',
    command:
      '{"github":{"type":"http","url":"https://api.githubcopilot.com/mcp/","headers":{"Authorization":"Bearer <token>"}}}',
    keyFrom: 'github.com/settings/tokens',
  },
  {
    name: 'Bitwarden',
    note: 'Your password vault, unlocked',
    command: 'BW_SESSION= npx -y @bitwarden/mcp-server',
    keyFrom: 'bw unlock in a terminal',
  },
  {
    name: 'Context7',
    note: 'Up to date docs for any library',
    command: 'npx -y @upstash/context7-mcp',
  },
  {
    name: 'Brave Search',
    note: 'Web search with a free key',
    command: 'BRAVE_API_KEY= npx -y @brave/brave-search-mcp-server',
    keyFrom: 'brave.com/search/api',
  },
  {
    name: 'Firecrawl',
    note: 'Read whole websites',
    command: 'FIRECRAWL_API_KEY= npx -y firecrawl-mcp',
    keyFrom: 'firecrawl.dev',
  },
  {
    name: 'Exa',
    note: 'Search built for AI',
    command: 'EXA_API_KEY= npx -y exa-mcp-server',
    keyFrom: 'dashboard.exa.ai',
  },
  {
    name: 'Composio',
    note: 'Hundreds of apps through one link',
    linkFrom: 'your Composio dashboard',
  },
  { name: 'Postiz', note: 'Schedule social posts', linkFrom: 'Postiz settings' },
];
