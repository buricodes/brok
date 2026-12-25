import base64, json, os, socket, struct, time, urllib.request

HOST, PORT = '127.0.0.1', 9222


def _get(path, method='GET'):
    request = urllib.request.Request(f'http://{HOST}:{PORT}{path}', method=method)
    with urllib.request.urlopen(request, timeout=15) as answer:
        return json.loads(answer.read() or b'null')


class Page:
    def __init__(self, url='about:blank', wait=2.0):
        self.tab = _get('/json/new?about:blank', 'PUT')
        self.n = 0
        self.sock = socket.create_connection((HOST, PORT), timeout=60)
        path = self.tab['webSocketDebuggerUrl'].split(str(PORT), 1)[1]
        key = base64.b64encode(os.urandom(16)).decode()
        self.sock.sendall(f'GET {path} HTTP/1.1\r\nHost: {HOST}:{PORT}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n'.encode())
        self.buf = b''
        while b'\r\n\r\n' not in self.buf:
            self.buf += self._more()
        self.buf = self.buf.split(b'\r\n\r\n', 1)[1]
        self.send('Page.enable')
        if url != 'about:blank':
            self.open(url, wait)

    def _more(self):
        data = self.sock.recv(65536)
        if not data:
            raise ConnectionError('the browser closed the page')
        return data

    def _take(self, size):
        while len(self.buf) < size:
            self.buf += self._more()
        out, self.buf = self.buf[:size], self.buf[size:]
        return out

    def _read(self):
        whole = b''
        while True:
            head = self._take(2)
            size = head[1] & 127
            if size == 126:
                size = struct.unpack('>H', self._take(2))[0]
            elif size == 127:
                size = struct.unpack('>Q', self._take(8))[0]
            data, kind = self._take(size), head[0] & 15
            if kind in (0, 1, 2):
                whole += data
                if head[0] & 128:
                    return json.loads(whole)

    def send(self, method, **params):
        self.n += 1
        data = json.dumps({'id': self.n, 'method': method, 'params': params}).encode()
        size, mask = len(data), os.urandom(4)
        head = bytes([129]) + (bytes([128 | size]) if size < 126 else bytes([254]) + struct.pack('>H', size) if size < 65536 else bytes([255]) + struct.pack('>Q', size))
        self.sock.sendall(head + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))
        while True:
            answer = self._read()
            if answer.get('id') == self.n:
                if 'error' in answer:
                    raise RuntimeError(answer['error'].get('message', 'the browser refused'))
                return answer['result']

    def open(self, url, wait=2.0):
        failed = self.send('Page.navigate', url=url).get('errorText')
        if failed:
            raise RuntimeError(f'{url}: {failed}')
        until = time.time() + 30
        while time.time() < until and self.js('document.readyState') != 'complete':
            time.sleep(0.3)
        time.sleep(wait)

    def js(self, code):
        out = self.send('Runtime.evaluate', expression=code, returnByValue=True, awaitPromise=True)
        if 'exceptionDetails' in out:
            raise RuntimeError(out['exceptionDetails'].get('exception', {}).get('description', 'the page script failed'))
        return out['result'].get('value')

    def wait_for(self, selector, seconds=15):
        until = time.time() + seconds
        while time.time() < until:
            if self.js(f'!!document.querySelector({json.dumps(selector)})'):
                return True
            time.sleep(0.4)
        return False

    def scroll(self, times=1, wait=1.2):
        for _ in range(times):
            self.js('window.scrollBy(0, innerHeight * 1.6)')
            time.sleep(wait)

    def close(self):
        try:
            _get('/json/close/' + self.tab['id'])
        except Exception:
            pass

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()
