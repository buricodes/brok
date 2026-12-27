import assert from 'node:assert/strict';
import net from 'node:net';
import { after, before, test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { startBrok } from '../helpers/brok.mjs';

const PORT = 9856;
let brok;

before(async () => {
  brok = await startBrok(PORT);
});
after(() => brok.stop());

const cutAfter = async words => {
  const socket = net.connect(PORT, '127.0.0.1');
  await new Promise(resolve => socket.once('connect', resolve));
  if (words) socket.write(words);
  await wait(30);
  socket.resetAndDestroy();
  await wait(60);
};

test('a connection cut at any moment does not end Brok', async () => {
  await cutAfter('');
  await cutAfter('GET /brok/providers HTTP/1.1\r\n');
  await cutAfter('PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n');
  await cutAfter(
    'GET /brok/stt-live HTTP/1.1\r\nhost: 127.0.0.1\r\nupgrade: websocket\r\nconnection: upgrade\r\n\r\n',
  );
  assert.equal((await brok.get('/brok/providers')).status, 200);
});
