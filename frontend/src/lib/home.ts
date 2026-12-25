const NOTCH_HOME = 'http://127.0.0.1:8799';

export const HOME = location.protocol === 'file:' ? NOTCH_HOME : location.origin;
export const LIVE_HOME = HOME.replace(/^http/, 'ws');

export const postJson = (address: string, body: object = {}, options: RequestInit = {}) =>
  fetch(`${HOME}${address}`, {
    ...options,
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
