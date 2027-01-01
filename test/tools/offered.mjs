import { useSandbox } from '../helpers/sandbox.mjs';

const [platform, hasKey] = process.argv.slice(2);
Object.defineProperty(process, 'platform', { value: platform });
const sandbox = useSandbox({ BROK_NOTCH_URL: 'http://127.0.0.1:1', BROK_CLAUDE: '/usr/bin/false' });
sandbox.writeDatabase({
  agents: { brok: { id: 'brok', name: 'Brok', kind: 1 }, nova: { id: 'nova', name: 'Nova', kind: 1 } },
  settings: { mainAgentId: 'brok' },
});

const Config = await import('../../backend/src/config/config.ts');
const Tools = await import('../../backend/src/modules/tools/index.ts');
if (hasKey) Config.set({ apiProvider: 'anthropic', apiModel: 'stand-in', apiKey: 'stand-in' });

async function listFor(agentId) {
  const token = Tools.urlFor(agentId, 1).split('/').pop();
  let answer = '';
  const response = { on: () => {}, writeHead: () => {}, end: text => (answer = text) };
  const question = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  await Tools.handleMcp({ method: 'POST' }, response, Buffer.from(question), token);
  return JSON.parse(answer).result.tools.map(({ _meta, ...tool }) => tool);
}

const lists = { main: await listFor('brok'), worker: await listFor('nova'), api: Tools.toolSpecs() };
process.stdout.write(JSON.stringify(lists), () => process.exit());
