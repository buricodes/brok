import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { signRelease } from './signrelease.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = cmd => execSync(cmd, { cwd: root, stdio: 'inherit' });
const out = cmd => execSync(cmd, { cwd: root }).toString().trim();
const pkgFile = path.join(root, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
const [arg, ...noteWords] = process.argv.slice(2);
const build = arg === '--build-only';

function bump(v, kind) {
  const [a, b, c] = v.split('.').map(Number);
  return kind === 'major' ? `${a + 1}.0.0` : kind === 'minor' ? `${a}.${b + 1}.0` : `${a}.${b}.${c + 1}`;
}

function buildAll() {
  run('node tools/package-mascot.mjs');
  const app = path.join(root, 'dist.noindex/Brok.app');
  const zip = path.join(root, 'dist.noindex/Brok-mac.zip');
  fs.rmSync(zip, { force: true });
  run(`/usr/bin/ditto -c -k --sequesterRsrc --keepParent "${app}" "${zip}"`);
  run('node tools/package-linux.mjs x64,arm64');
  const files = [
    zip,
    path.join(root, 'dist.noindex/Brok-linux-x64.tar.gz'),
    path.join(root, 'dist.noindex/Brok-linux-arm64.tar.gz'),
  ];
  return files.flatMap(file => [file, signRelease(file)]);
}

if (build) {
  buildAll();
  process.exit(0);
}

const version = !arg
  ? bump(pkg.version, 'patch')
  : ['patch', 'minor', 'major'].includes(arg)
    ? bump(pkg.version, arg)
    : arg.replace(/^v/, '');
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error('Usage: npm run release -- [patch|minor|major|1.2.3] "What changed"');
  process.exit(1);
}
if (out('git status --porcelain')) {
  console.error('Commit or stash your changes first, then release.');
  process.exit(1);
}
if (out(`git tag -l v${version}`)) {
  console.error(`v${version} already exists.`);
  process.exit(1);
}
const notes = noteWords.join(' ').trim() || `Brok ${version}`;

pkg.version = version;
fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2) + '\n');
const assets = buildAll();
run(
  `git add package.json && (git diff --cached --quiet || git commit -m "Brok ${version}") && git tag v${version}`,
);
run('git push && git push --tags');
const nf = path.join(root, 'dist.noindex/notes.md');
fs.writeFileSync(nf, notes);
run(
  `gh release create v${version} ${assets.map(a => `"${a}"`).join(' ')} --title "Brok ${version}" --notes-file "${nf}"`,
);
console.log(`\nReleased Brok ${version}. Everyone running Brok sees the update within a few hours.`);
