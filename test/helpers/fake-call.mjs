import http from 'node:http';

const PAGE = `<!doctype html><meta charset="utf-8"><title>Call</title>
<style>[hidden]{display:none!important}</style>
<main id="lobby"><button id="mute">Continue without microphone and camera</button>
<input id="name" aria-label="Your name"><button id="ask" disabled>Ask to join</button><a href="#">Sign in</a></main>
<main id="wait" hidden><p>Asking to be let in…</p><button>Leave call</button></main>
<main id="call" hidden><button id="leave">Leave call</button><button id="open">Chat with everyone</button>
<div id="rows"></div><textarea id="write" hidden aria-label="Send a message"></textarea></main>
<main id="gone" hidden><p id="why"></p></main>
<script>
const at = id => document.getElementById(id);
const show = id => { for (const each of document.querySelectorAll('main')) each.hidden = each.id !== id; };
const tell = (what, words = '') => fetch('/told', { method: 'POST', body: JSON.stringify([what, words]) });
const add = (from, text) => { const row = document.createElement('div'); row.dataset.senderName = from;
  const words = document.createElement('div'); words.dataset.messageId = String(Math.random()); words.textContent = text;
  row.append(words); at('rows').append(row); };
at('mute').onclick = event => { event.target.remove(); tell('muted'); };
at('name').oninput = event => { at('ask').disabled = !event.target.value; };
at('ask').onclick = () => { tell('asked', at('name').value); show('wait'); };
at('open').onclick = () => { at('write').hidden = false; };
at('write').onkeydown = event => { if (event.key !== 'Enter') return; event.preventDefault();
  tell('wrote', at('write').value); add('You', at('write').value); at('write').value = ''; };
at('leave').onclick = () => { tell('left'); at('why').textContent = 'You left the meeting'; show('gone'); };
const orders = new EventSource('/orders');
orders.onmessage = ({ data }) => { const [what, ...given] = JSON.parse(data);
  if (what === 'letIn') show('call');
  if (what === 'refuse') { at('why').textContent = 'Someone in the call denied your request to join'; show('gone'); }
  if (what === 'say') add(...given);
  if (what === 'end') { at('why').textContent = 'The meeting has ended'; show('gone'); } };
</script>`;

export async function startFakeCall() {
  const pages = new Set();
  const call = {
    told: [],
    order: (...order) => {
      for (const page of pages) page.write(`data: ${JSON.stringify(order)}\n\n`);
    },
    said: what => call.told.filter(([each]) => each === what).map(([, words]) => words),
    stop: () => {
      server.closeAllConnections();
      server.close();
    },
  };
  const server = http.createServer(async (request, response) => {
    if (request.url === '/orders') {
      response.writeHead(200, { 'content-type': 'text/event-stream' }).write('\n');
      pages.add(response);
      return response.on('close', () => pages.delete(response));
    }
    if (request.url === '/told') {
      let body = '';
      for await (const part of request) body += part;
      call.told.push(JSON.parse(body));
      return response.end('{}');
    }
    return response.writeHead(200, { 'content-type': 'text/html' }).end(PAGE);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  call.url = `http://127.0.0.1:${server.address().port}`;
  return call;
}
