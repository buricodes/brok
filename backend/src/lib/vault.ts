import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as KeyStore from './keystore.ts';
import * as Platform from './platform.ts';

const CIPHER = 'aes-256-gcm';
const KEY_BYTES = 32;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const ACCOUNT = 'vault';

function lock(text: string, key: Buffer) {
  const nonce = crypto.randomBytes(NONCE_BYTES);
  const cipher = crypto.createCipheriv(CIPHER, key, nonce);
  const locked = Buffer.concat([cipher.update(text), cipher.final()]);
  return Buffer.concat([nonce, locked, cipher.getAuthTag()]);
}

function unlock(bytes: Buffer, key: Buffer) {
  const end = bytes.length - TAG_BYTES;
  const decipher = crypto.createDecipheriv(CIPHER, key, bytes.subarray(0, NONCE_BYTES));
  decipher.setAuthTag(bytes.subarray(end));
  const opened = [decipher.update(bytes.subarray(NONCE_BYTES, end)), decipher.final()];
  return Buffer.concat(opened).toString();
}

class Vault<Value> {
  private readonly file: string;
  private readonly service: string;
  private savedKey: Buffer | null = null;
  private saved: Record<string, Value> | null = null;

  constructor(file: string, service: string) {
    this.file = file;
    this.service = service;
  }

  private setAside() {
    fs.renameSync(this.file, this.file + '.old');
  }

  private key() {
    if (this.savedKey) return this.savedKey;
    let text = KeyStore.look(this.service, ACCOUNT);
    if (!/^[0-9a-f]{64}$/.test(text)) {
      text = crypto.randomBytes(KEY_BYTES).toString('hex');
      KeyStore.write(this.service, ACCOUNT, text);
      if (fs.existsSync(this.file)) this.setAside();
    }
    this.savedKey = Buffer.from(text, 'hex');
    return this.savedKey;
  }

  private load(): Record<string, Value> {
    const key = this.key();
    if (!fs.existsSync(this.file)) return {};
    const bytes = fs.readFileSync(this.file);
    try {
      return JSON.parse(unlock(bytes, key));
    } catch {
      this.setAside();
      return {};
    }
  }

  contents() {
    this.saved ||= this.load();
    return this.saved;
  }

  store() {
    const locked = lock(JSON.stringify(this.saved), this.key());
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file + '.tmp', locked, { mode: 0o600 });
    fs.renameSync(this.file + '.tmp', this.file);
  }
}

export function vault<Value>(name: string, service: string) {
  const kept = new Vault<Value>(path.join(Platform.DATA, name), service);
  return {
    read: (id: string): Value | null => kept.contents()[id] || null,
    write(id: string, value: Value) {
      kept.contents()[id] = value;
      kept.store();
    },
    remove(id: string) {
      const contents = kept.contents();
      if (!contents[id]) return;
      delete contents[id];
      kept.store();
    },
  };
}
