import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function useSandbox(settings = {}) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-test-'));
  Object.assign(process.env, {
    HOME: `${folder}-home`,
    BROK_DATA: folder,
    BROK_LIBRARY: `${folder}-library`,
    BROK_WITHOUT_KEY: '1',
    BROK_MODEL_PORTS: '',
    BROK_KEYS_FILE: path.join(folder, 'keys.json'),
    ...settings,
  });
  fs.mkdirSync(process.env.HOME);
  fs.mkdirSync(process.env.BROK_LIBRARY);
  const writeConfig = config => fs.writeFileSync(path.join(folder, 'config.json'), JSON.stringify(config));
  writeConfig({ boxes: false });
  process.on('exit', () => {
    for (const place of [folder, `${folder}-home`, `${folder}-library`])
      fs.rmSync(place, { recursive: true, force: true });
  });
  return {
    folder,
    writeConfig,
    writeDatabase: data => fs.writeFileSync(path.join(folder, 'brok-db.json'), JSON.stringify(data)),
    addClip: (name, content = 'clip') => {
      const file = path.join(process.env.BROK_LIBRARY, name);
      fs.writeFileSync(file, content);
      return file;
    },
  };
}

export function chatRow(id, body) {
  const seq = Number(String(id).replace(/\D/g, '')) || 1;
  return {
    seq,
    updatedSeq: seq,
    entryId: id,
    kind: body.kind,
    body: { id, timestampMs: Date.now(), ...body },
  };
}
