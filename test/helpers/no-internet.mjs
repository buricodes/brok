const HERE = new Set(['127.0.0.1', 'localhost', '[::1]']);
const STAND_IN = process.env.FAKE_INTERNET;
const really = globalThis.fetch;

globalThis.fetch = (address, options) => {
  const url = new URL(typeof address === 'string' ? address : address.url);
  if (HERE.has(url.hostname)) return really(address, options);
  if (!STAND_IN) return Promise.reject(new Error(`No internet in tests: ${url.hostname}`));
  return really(`${STAND_IN}/${url.hostname}${url.pathname}`, options);
};
