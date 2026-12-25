import crypto from 'node:crypto';

export const fingerprint = value =>
  crypto
    .createHash('sha256')
    .update(typeof value === 'string' ? value : JSON.stringify(value))
    .digest('hex')
    .slice(0, 16);
export const wordsOf = tools =>
  Object.fromEntries(
    tools.map(({ name, description, inputSchema, ...rest }) => {
      const flags = Object.entries(rest).filter(([, value]) => typeof value !== 'function');
      return [name, fingerprint([description, inputSchema, flags])];
    }),
  );
