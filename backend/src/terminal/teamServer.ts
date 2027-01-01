import readline from 'node:readline';
import { GatewayFailure } from './gateway.ts';
import { TEAM_TOOLS } from './teamTools.ts';

const USUAL_VERSION = '2025-06-18';
const UNKNOWN_METHOD = { code: -32601, message: 'method not found' };
const UNKNOWN_TOOL = { code: -32602, message: 'unknown tool' };

interface Message {
  id?: string | number;
  method?: string;
  params?: { protocolVersion?: string; name?: string; arguments?: object };
}
type Answer = { result: object } | { error: object };

function read(line: string): Message | null {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}
function explain(error: unknown) {
  const kind = error instanceof GatewayFailure ? error.kind : 'refused';
  if (kind === 'noKey') return 'No Brok team key. Make one in Brok, Settings, Apps.';
  if (kind === 'notRunning') return 'Brok is not running on this Mac.';
  return (error as Error).message;
}
const asText = (text: string) => ({ content: [{ type: 'text', text }] });

const HOW_TO_USE =
  "The user's own team of Bots in their Brok app. Start with list_bots, then give work to a Bot with send_to_bot. Jobs can take minutes: for long ones pass wait false and look later with read_bot_chat.";
const start = ({ params }: Message) => ({
  protocolVersion: params?.protocolVersion || USUAL_VERSION,
  capabilities: { tools: {} },
  serverInfo: { name: 'brok-team', version: '1.0.0' },
  instructions: HOW_TO_USE,
});
const listTools = () => ({
  tools: TEAM_TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })),
});
const missingIn = ({ required = [] }: { required?: string[] }, given: object = {}) =>
  required.find(name => !String((given as Record<string, unknown>)[name] ?? '').trim());

async function callTool({ params }: Message): Promise<Answer> {
  const tool = TEAM_TOOLS.find(({ name }) => name === params?.name);
  if (!tool) return { error: UNKNOWN_TOOL };
  const missing = missingIn(tool.inputSchema, params!.arguments);
  if (missing) return { result: { ...asText(`Error: ${missing} is missing.`), isError: true } };
  try {
    return { result: asText(await tool.run((params!.arguments || {}) as Parameters<typeof tool.run>[0])) };
  } catch (error) {
    return { result: { ...asText('Error: ' + explain(error)), isError: true } };
  }
}

async function answer(message: Message): Promise<Answer> {
  if (message.method === 'initialize') return { result: start(message) };
  if (message.method === 'ping') return { result: {} };
  if (message.method === 'tools/list') return { result: listTools() };
  if (message.method === 'tools/call') return callTool(message);
  return { error: UNKNOWN_METHOD };
}

export function serveTeam() {
  readline.createInterface({ input: process.stdin }).on('line', async line => {
    const message = read(line);
    if (!message || message.id === undefined) return;
    const reply = { jsonrpc: '2.0', id: message.id, ...(await answer(message)) };
    process.stdout.write(JSON.stringify(reply) + '\n');
  });
}
