// usage: node cdp.mjs shot out.png [titleFilter] | node cdp.mjs eval "js" [titleFilter] | node cdp.mjs list
const port = process.env.CDP_PORT || 9333;
const [cmd, arg, filt] = process.argv.slice(2);
const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
if (cmd === 'list') {
  for (const t of list) console.log(t.type, t.title, t.url, t.id);
  process.exit(0);
}
const pages = list.filter(t => t.type === 'page' && (!filt || (t.title + t.url).includes(filt)));
if (!pages.length) {
  console.error('no page');
  process.exit(1);
}
// default: the biggest window (main window); PAGE=n picks by index
async function area(t) {
  const w = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => (w.onopen = r));
  const v = await new Promise(r => {
    w.onmessage = e => r(JSON.parse(e.data).result?.result?.value ?? 0);
    w.send(
      JSON.stringify({
        id: 1,
        method: 'Runtime.evaluate',
        params: { expression: 'innerWidth*innerHeight', returnByValue: true },
      }),
    );
  });
  w.close();
  return v;
}
let t = pages[0];
if (process.env.PAGE) t = pages[Number(process.env.PAGE)];
else if (pages.length > 1) {
  let best = -1;
  for (const p of pages) {
    const a = await area(p);
    if (a > best) {
      best = a;
      t = p;
    }
  }
}
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 0;
const pend = new Map();
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) {
    pend.get(m.id)(m);
    pend.delete(m.id);
  }
};
await new Promise(r => (ws.onopen = r));
const send = (method, params = {}) =>
  new Promise(r => {
    const i = ++id;
    pend.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
if (cmd === 'shot') {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  (await import('node:fs')).writeFileSync(arg, Buffer.from(r.result.data, 'base64'));
  console.log('saved', arg);
} else if (cmd === 'type') {
  if (process.env.NOFOCUS !== '1')
    await send('Runtime.evaluate', {
      expression: `(document.querySelector('[contenteditable=true]')||document.querySelector('textarea')).focus()`,
    });
  await send('Input.insertText', { text: arg });
  if (process.env.ENTER !== '0') {
    for (const type of ['keyDown', 'keyUp'])
      await send('Input.dispatchKeyEvent', {
        type,
        key: 'Enter',
        code: 'Enter',
        windowsVirtualKeyCode: 13,
        nativeVirtualKeyCode: 13,
        text: type === 'keyDown' ? '\r' : undefined,
      });
  }
  console.log('typed');
} else if (cmd === 'upload') {
  const doc = await send('DOM.getDocument', { depth: -1, pierce: true });
  const q = await send('DOM.querySelectorAll', {
    nodeId: doc.result.root.nodeId,
    selector: 'input[type=file]',
  });
  const ids = q.result.nodeIds;
  if (!ids.length) {
    console.log('no file input');
  } else {
    await send('DOM.setFileInputFiles', { files: [arg], nodeId: ids[0] });
    console.log('attached to', ids.length, 'inputs (first)');
  }
} else if (cmd === 'key') {
  const codes = { Escape: 27, Enter: 13, Backspace: 8, Tab: 9 };
  for (const type of ['keyDown', 'keyUp'])
    await send('Input.dispatchKeyEvent', {
      type,
      key: arg,
      code: arg,
      windowsVirtualKeyCode: codes[arg] ?? 0,
    });
  console.log('key', arg);
} else if (cmd === 'click') {
  const r = await send('Runtime.evaluate', {
    expression: `(()=>{const el=[...document.querySelectorAll('button,[role=button],a,[role=menuitem],[role=option]')].find(b=>(b.getAttribute('aria-label')||b.textContent||'').trim().includes(${JSON.stringify(arg)}));if(!el)return 'not found';const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`,
    returnByValue: true,
  });
  const v = r.result.result.value;
  if (!Array.isArray(v)) {
    console.log(v);
  } else {
    for (const type of ['mousePressed', 'mouseReleased'])
      await send('Input.dispatchMouseEvent', { type, x: v[0], y: v[1], button: 'left', clickCount: 1 });
    console.log('clicked', v);
  }
} else if (cmd === 'eval') {
  const r = await send('Runtime.evaluate', { expression: arg, awaitPromise: true, returnByValue: true });
  console.log(JSON.stringify(r.result.result?.value ?? r.result, null, 1));
}
ws.close();
process.exit(0);
