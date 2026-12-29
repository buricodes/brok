import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildMacApp } from './mac-app/build.mjs';
import { checkTypeScriptRuns } from './runs-typescript.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await buildMacApp();
const stage = path.join(root, 'build-mascot');
fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });

const BUILT_ON_THIS_MAC = ['ptt-tap', 'flow-insert', 'keytap.node', 'brokkit.node'];
const source = path.join(root, 'mascot');
for (const name of [...BUILT_ON_THIS_MAC, 'dist'])
  fs.cpSync(path.join(source, name), path.join(stage, name), { recursive: true });
fs.copyFileSync(path.join(root, 'desktop/icon.png'), path.join(stage, 'tray.png'));
fs.chmodSync(path.join(stage, 'ptt-tap'), 0o755);
fs.chmodSync(path.join(stage, 'flow-insert'), 0o755);
fs.writeFileSync(
  path.join(stage, 'package.json'),
  JSON.stringify(
    { name: 'brok-mascot', version: '1.0.0', productName: 'Brok', main: 'dist/main.cjs' },
    null,
    2,
  ),
);

const be = (await import('./stage-backend.mjs')).stageBackend(root);

const pk = path.join(root, 'node_modules/@electron/packager/dist/index.js');
if (!fs.existsSync(pk)) throw new Error('Run npm install in the Brok folder first');
const { packager } = await import(pk);
const out = path.join(root, 'dist.noindex');
fs.rmSync(path.join(out, 'Brok-darwin-arm64'), { recursive: true, force: true });
const [appPath] = await packager({
  dir: stage,
  name: 'Brok',
  executableName: 'Brok',
  out,
  overwrite: true,
  electronVersion: '43.8.9',
  platform: 'darwin',
  arch: process.arch,
  asar: false,
  prune: false,
  icon: path.join(root, 'vendor/icon.icns'),
  appBundleId: 'local.brok.mascot',
  extraResource: [be],
  derefSymlinks: true,
  appCategoryType: 'public.app-category.productivity',
  extendInfo: {
    LSUIElement: true,
    CFBundleDocumentTypes: [
      {
        CFBundleTypeName: 'Brok Bot',
        CFBundleTypeRole: 'Viewer',
        LSHandlerRank: 'Owner',
        LSItemContentTypes: ['local.brok.bot'],
      },
    ],
    UTExportedTypeDeclarations: [
      {
        UTTypeIdentifier: 'local.brok.bot',
        UTTypeDescription: 'Brok Bot',
        UTTypeConformsTo: ['public.data'],
        UTTypeTagSpecification: { 'public.filename-extension': ['brokbot'] },
      },
    ],
    NSMicrophoneUsageDescription: 'Brok uses the microphone so you can talk to it.',
    NSAudioCaptureUsageDescription:
      'Brok listens to the sound of a call when you ask it to take meeting notes.',
    NSCalendarsFullAccessUsageDescription:
      'Brok reads and adds events when you ask your Bots about your calendar.',
    NSCalendarsUsageDescription: 'Brok reads and adds events when you ask your Bots about your calendar.',
    NSRemindersFullAccessUsageDescription: 'Brok reads, adds and ticks off reminders when you ask your Bots.',
    NSRemindersUsageDescription: 'Brok reads, adds and ticks off reminders when you ask your Bots.',
    NSContactsUsageDescription: 'Brok looks up people in your contacts when you ask your Bots.',
    NSAppleEventsUsageDescription:
      'Brok uses Notes, Mail and your music app when you ask it to, and works in its own window of your browser.',
  },
});
const final = path.join(out, 'Brok.app');
fs.rmSync(final, { recursive: true, force: true });
fs.renameSync(path.join(appPath, 'Brok.app'), final);
fs.rmSync(appPath, { recursive: true, force: true });
checkTypeScriptRuns(path.join(final, 'Contents/MacOS/Brok'), path.join(final, 'Contents/Resources/backend'));
const { execSync } = await import('node:child_process');
const kc = path.join(root, 'build/brok-signing.keychain-db');
const IDENT = 'Brok Local Signing';
function sign(target, deep = false) {
  execSync(`codesign --force ${deep ? '--deep ' : ''}--keychain "${kc}" --sign "${IDENT}" "${target}"`, {
    stdio: 'inherit',
  });
}
if (fs.existsSync(kc)) {
  const pass =
    process.env.BROK_KEYCHAIN_PASS || fs.readFileSync(path.join(root, 'build/keychain.pass'), 'utf8').trim();
  fs.chmodSync(path.dirname(kc), 0o700);
  fs.chmodSync(kc, 0o600);
  execSync('security -i', {
    input: `unlock-keychain -p "${pass}" "${kc}"\n`,
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  const res = path.join(final, 'Contents/Resources/app');
  for (const b of ['keytap.node', 'brokkit.node'])
    execSync(`strip -S -x "${path.join(res, b)}"`, { stdio: ['ignore', 'inherit', 'ignore'] });
  for (const b of ['ptt-tap', 'flow-insert', 'keytap.node', 'brokkit.node']) sign(path.join(res, b));
  // Deep-sign so the nested Electron frameworks and helper apps are validly signed too. Without this the
  // bundle fails deep validation, so TCC cannot validate the running process and Accessibility grants never
  // take effect (the toggle shows on but AXIsProcessTrusted stays false). The verify below gates bad builds.
  sign(final, true);
  execSync(`codesign --verify --deep --strict --verbose=2 "${final}"`, { stdio: 'inherit' });
  console.log('packaged + deep-signed (verified)', final);
} else {
  execSync(`codesign --force --deep --sign - "${final}"`, { stdio: 'inherit' });
  console.log('packaged (adhoc, no stable keychain)', final);
}
