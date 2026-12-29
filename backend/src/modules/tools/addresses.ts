import crypto from 'node:crypto';

const TOKEN_BYTES = 18;
const botOfToken = new Map<string, string>();
const botOfLook = new Map<string, string>();

function tokenIn(tokens: Map<string, string>, agentId: string) {
  const known = [...tokens].find(([, id]) => id === agentId)?.[0];
  if (known) return known;
  const token = crypto.randomBytes(TOKEN_BYTES).toString('base64url');
  tokens.set(token, agentId);
  return token;
}
const addressFor = (token: string, port: number | string) => `http://127.0.0.1:${port}/mcp/${token}`;

export const urlFor = (agentId: string, port: number | string) =>
  addressFor(tokenIn(botOfToken, agentId), port);
export const lookUrlFor = (agentId: string, port: number | string) =>
  addressFor(tokenIn(botOfLook, agentId), port);
export const botWith = (token: string) => botOfToken.get(token);
export const lookerWith = (token: string) => botOfLook.get(token);
