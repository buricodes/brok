import crypto from 'node:crypto';

const TOKEN_BYTES = 18;
const botOfToken = new Map<string, string>();

function tokenOf(agentId: string) {
  const known = [...botOfToken].find(([, id]) => id === agentId)?.[0];
  if (known) return known;
  const token = crypto.randomBytes(TOKEN_BYTES).toString('base64url');
  botOfToken.set(token, agentId);
  return token;
}
export const urlFor = (agentId: string, port: number | string) =>
  `http://127.0.0.1:${port}/mcp/${tokenOf(agentId)}`;
export const botWith = (token: string) => botOfToken.get(token);
