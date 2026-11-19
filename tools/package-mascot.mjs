import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stage = path.join(root, 'build-mascot');
fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });

for (const f of ['main.cjs', 'preload.cjs', 'index.html', 'mascot.js', 'brok.png', 'ptt-tap', 'flow-insert']) {
  fs.copyFileSync(path.join(root, 'mascot', f), path.join(stage, f));
}
fs.chmodSync(path.join(stage, 'ptt-tap'), 0o755);
fs.chmodSync(path.join(stage, 'flow-insert'), 0o755);
fs.writeFileSync(path.join(stage, 'package.json'), JSON.stringify({ name: 'brok-mascot', version: '1.0.0', productName: 'Brok', main: 'main.cjs' }, null, 2));

const { packager } = await import(path.join(root, 'shell/node_modules/@electron/packager/dist/index.js'));
const out = path.join(root, 'dist');
fs.rmSync(path.join(out, 'Brok-darwin-arm64'), { recursive: true, force: true });
const [appPath] = await packager({
  dir: stage, name: 'Brok', executableName: 'Brok', out, overwrite: true,
  electronVersion: '43.8.9', platform: 'darwin', arch: process.arch, asar: false, prune: false,
  icon: path.join(root, 'vendor/icon.icns'), appBundleId: 'local.brok.mascot', appCategoryType: 'public.app-category.productivity',
  extendInfo: {
    LSUIElement: true,
    NSMicrophoneUsageDescription: 'Brok uses the microphone so you can talk to it.',
  },
});
const final = path.join(out, 'Brok.app');
fs.rmSync(final, { recursive: true, force: true });
fs.renameSync(path.join(appPath, 'Brok.app'), final);
fs.rmSync(appPath, { recursive: true, force: true });
const { execSync } = await import('node:child_process');
const kc = path.join(root, 'build/brok-signing.keychain-db');
const IDENT = 'Brok Local Signing';
function sign(target) {
  execSync(`codesign --force --keychain "${kc}" --sign "${IDENT}" "${target}"`, { stdio: 'inherit' });
}
if (fs.existsSync(kc)) {
  execSync(`security unlock-keychain -p brokpass "${kc}"`, { stdio: 'inherit' });
  const res = path.join(final, 'Contents/Resources/app');
  for (const b of ['ptt-tap', 'flow-insert']) sign(path.join(res, b));
  sign(final);
  console.log('packaged + stable-signed', final);
} else {
  execSync(`codesign --force --deep --sign - "${final}"`, { stdio: 'inherit' });
  console.log('packaged (adhoc, no stable keychain)', final);
}
