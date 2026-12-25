const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function openTab(chromePort, { before = '', redirect } = {}) {
  const page = await (
    await fetch(`http://127.0.0.1:${chromePort}/json/new?about:blank`, { method: 'PUT' })
  ).json();
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => Object.assign(socket, { onopen: resolve, onerror: reject }));
  const waiting = new Map();
  const errors = [];
  let lastId = 0;

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      lastId += 1;
      waiting.set(lastId, { resolve, reject });
      socket.send(JSON.stringify({ id: lastId, method, params }));
    });

  socket.onmessage = ({ data }) => {
    const { id, result, error, method, params } = JSON.parse(data);
    if (id) {
      const { resolve, reject } = waiting.get(id);
      waiting.delete(id);
      if (error) reject(new Error(error.message));
      else resolve(result);
    }
    if (method === 'Runtime.exceptionThrown') {
      const { exception, text } = params.exceptionDetails;
      errors.push(exception?.description || text);
    }
    if (method === 'Fetch.requestPaused') {
      const url = params.request.url.replace(redirect.from, redirect.to);
      send('Fetch.continueRequest', { requestId: params.requestId, url }).catch(() => {});
    }
  };

  await send('Page.enable');
  await send('Page.bringToFront');
  await send('Runtime.enable');
  if (before) await send('Page.addScriptToEvaluateOnNewDocument', { source: before });
  if (redirect) await send('Fetch.enable', { patterns: [{ urlPattern: `${redirect.from}/*` }] });

  const read = async expression => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  };

  return {
    errors,
    send,
    read,
    open: url => send('Page.navigate', { url }),
    until: async (expression, ms = 8000) => {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        if (await read(expression).catch(() => false)) return;
        await pause(50);
      }
      throw new Error(`Never happened: ${expression}\n${errors.join('\n')}`);
    },
  };
}
