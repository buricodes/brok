import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSavedFile } from '../../backend/src/modules/browser/savedFile.ts';

const FOLDER = '/home/sam/.local/share/brok/bots/nova';
const check = filename => () => checkSavedFile({ filename }, FOLDER);

test('normal names are fine, also when Brok itself lives in a hidden folder', () => {
  for (const name of [undefined, 'a.pdf', 'trips/a.pdf', `${FOLDER}/a.pdf`, '.playwright-mcp/a.yml'])
    assert.doesNotThrow(check(name));
});

test('hidden files and folders are refused however they are written', () => {
  for (const name of ['.env', 'x/../.secrets.env', '.claude/settings.json', `${FOLDER}/.mcp.json`])
    assert.throws(check(name), /without a dot/);
});
