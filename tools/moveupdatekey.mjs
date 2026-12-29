import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { KEY_FILE, publicPart, readFromKeychain, saveInKeychain } from './updatekey.mjs';

if (!fs.existsSync(KEY_FILE)) {
  console.log('build/update-key.pem is not there any more, so there is nothing to move.');
  process.exit();
}
const key = fs.readFileSync(KEY_FILE, 'utf8');
const isRemoving = process.argv.includes('--remove-file');

if (!isRemoving) saveInKeychain(key);
console.log('macOS now asks whether "security" may read the key. Press Allow, not Always Allow.');
if (publicPart(readFromKeychain()) !== publicPart(key))
  throw new Error('The key in the Keychain is not the same one. Nothing was removed.');
console.log('The key is safe in your Keychain.');

if (isRemoving) {
  fs.rmSync(KEY_FILE);
  console.log('build/update-key.pem is removed. Releases now read the key from the Keychain.');
} else {
  execFileSync('/usr/bin/pbcopy', { input: key });
  console.log('It is also on your clipboard. Paste it into your password manager as a backup, then run:');
  console.log('  node tools/moveupdatekey.mjs --remove-file');
}
