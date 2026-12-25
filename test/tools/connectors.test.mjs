import test from 'node:test';
import assert from 'node:assert/strict';
import { useFakePrograms } from '../helpers/fake-programs.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const LIST = [
  'Checking MCP server health...',
  'claude.ai Notion: https://mcp.notion.example/mcp (HTTP) - ✓ Connected',
  'plugin:tides:sea: https://sea.example - ! Needs authentication',
  'shop: npx (stdio) - ✗ Failed to connect',
].join('\n');
useSandbox({ BROK_CLAUDE: '/usr/bin/true' });
const started = useFakePrograms(() => ({ out: LIST }));
const Connectors = await import('../../backend/src/modules/tools/connectors.ts');

test('the connectors of Claude are read once and kept', async () => {
  await Connectors.ready();
  const connector = { type: 'http', connected: false, needsAuth: false };
  assert.deepEqual(Connectors.list(), [
    {
      ...connector,
      name: 'Notion',
      id: 'claude.ai Notion',
      url: 'https://mcp.notion.example/mcp',
      connected: true,
      source: 'claude.ai',
    },
    {
      ...connector,
      name: 'sea',
      id: 'plugin:tides:sea',
      url: 'https://sea.example',
      needsAuth: true,
      source: 'plugin',
    },
    { ...connector, name: 'shop', id: 'shop', url: 'npx', type: 'stdio', source: 'user' },
  ]);
  assert.equal(started.length, 1);
  assert.deepEqual(started[0].given, ['mcp', 'list']);
  assert.equal(started[0].options.timeout, 60_000);
});
