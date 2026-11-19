// node schema.mjs MethodName [depth]  -> dumps request/response field trees
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const pb = require('../shell/app/dist/electron-main/proto.cjs');
const [name, depthArg] = process.argv.slice(2); const maxD = Number(depthArg ?? 2);
function dump(T, d, seen) {
  if (!T?.fields) return;
  for (const f of T.fields.list()) {
    const t = f.kind === 'message' ? f.T.typeName : f.kind === 'enum' ? 'enum ' + f.T.typeName + '{' + f.T.values.map(v => v.no + '=' + v.name).join(',').slice(0, 300) + '}' : f.kind === 'map' ? `map<${f.K},${f.V.kind === 'message' ? f.V.T.typeName : f.V.kind}>` : 'scalar' + f.T;
    console.log('  '.repeat(d) + `${f.no} ${f.name}${f.repeated ? '[]' : ''}${f.oneof ? ' (oneof ' + f.oneof.name + ')' : ''}: ${t}`);
    const sub = f.kind === 'message' ? f.T : f.kind === 'map' && f.V.kind === 'message' ? f.V.T : null;
    if (sub && d < maxD && !seen.has(sub.typeName)) dump(sub, d + 1, new Set([...seen, sub.typeName]));
  }
}
for (const v of Object.values(pb)) if (v?.methods) for (const m of Object.values(v.methods)) if (m.name === name) {
  console.log(v.typeName + '/' + m.name, 'kind', m.kind); console.log('IN', m.I.typeName); dump(m.I, 1, new Set()); console.log('OUT', m.O.typeName); dump(m.O, 1, new Set());
}
