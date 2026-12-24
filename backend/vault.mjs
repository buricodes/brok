import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import * as Platform from './platform.mjs';
import * as KeyStore from './keystore.mjs';

export function vault(name, SERVICE) {
  const FILE = path.join(Platform.DATA, name);
  let secret = null;
  let box = null;

  function key() {
    if (secret) return secret;
    let k = KeyStore.look(SERVICE, 'vault');
    if (!/^[0-9a-f]{64}$/.test(k)) {
      k = crypto.randomBytes(32).toString('hex');
      KeyStore.write(SERVICE, 'vault', k);
      if (fs.existsSync(FILE)) fs.renameSync(FILE, FILE + '.old');
    }
    return (secret = Buffer.from(k, 'hex'));
  }

  function open() {
    if (box) return box;
    const k = key();
    if (!fs.existsSync(FILE)) return (box = {});
    const b = fs.readFileSync(FILE);
    try {
      const d = crypto.createDecipheriv('aes-256-gcm', k, b.subarray(0, 12));
      d.setAuthTag(b.subarray(b.length - 16));
      box = JSON.parse(Buffer.concat([d.update(b.subarray(12, b.length - 16)), d.final()]).toString());
    } catch {
      fs.renameSync(FILE, FILE + '.old');
      box = {};
    }
    return box;
  }

  function store() {
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
    const data = Buffer.concat([c.update(JSON.stringify(box)), c.final()]);
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE + '.tmp', Buffer.concat([iv, data, c.getAuthTag()]), { mode: 0o600 });
    fs.renameSync(FILE + '.tmp', FILE);
  }

  return {
    read: id => open()[id] || null,
    write(id, value) {
      open()[id] = value;
      store();
    },
    remove(id) {
      if (open()[id]) {
        delete box[id];
        store();
      }
    },
  };
}
