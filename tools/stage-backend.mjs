import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

export function stageBackend(root) {
  const be = path.join(root, 'build-mascot-backend', 'backend');
  fs.rmSync(path.dirname(be), { recursive: true, force: true });
  fs.mkdirSync(be, { recursive: true });
  for (const f of fs.readdirSync(path.join(root, 'backend'))) {
    if (/\.log$/.test(f) || ['compat', 'node_modules'].includes(f)) continue;
    fs.cpSync(path.join(root, 'backend', f), path.join(be, f), { recursive: true });
  }
  fs.writeFileSync(
    path.join(be, 'version.json'),
    JSON.stringify({ version: JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version }),
  );
  execSync('npm install --omit=dev --no-audit --no-fund --silent', { cwd: be, stdio: 'inherit' });
  return be;
}
