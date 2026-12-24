import fs from 'node:fs';
import path from 'node:path';

const html = ({ broken }) => `<!doctype html><meta charset="utf-8"><title>Order</title>
<style>body{font:18px system-ui;margin:40px}section{margin-top:900px}#done{display:none}</style>
<h1>Order bread</h1>
<button id="add">Add sourdough</button> <b id="count">0</b>
<label>Size <select id="size"><option value="s">Small</option><option value="l">Large</option></select></label>
<section>
<input id="name" placeholder="Your name"><input id="pass" type="password" placeholder="Password">
<button id="send">Send order</button><button disabled>Pay later</button>
<p id="done">Order received for <span id="who"></span></p>
</section>
<script>
let count = 0;
add.onclick = event => { count++; document.getElementById('count').textContent = count; window.trusted = event.isTrusted; };
send.onclick = () => { ${broken ? "throw new Error('orders is not a list')" : "who.textContent = document.getElementById('name').value + ', ' + size.value + (window.trusted ? ', really pressed' : '') + ', ' + pass.value.length; done.style.display = 'block'"} };
</script>`;

export function writeOrderPage(folder, options = {}) {
  fs.mkdirSync(folder, { recursive: true });
  const file = path.join(folder, 'index.html');
  fs.writeFileSync(file, html(options));
  return file;
}

export const ORDER_STEPS = [
  { title: 'Pick the bread', do: [{ click: 'Add sourdough' }, { choose: 'Large', in: 'Size' }] },
  {
    title: 'Send the order',
    do: [
      { type: 'Ada', into: 'Your name' },
      { type: 'secret1', into: 'Password' },
      { click: 'Send order' },
      { see: 'Order received for Ada, l, really pressed, 7' },
    ],
  },
];
