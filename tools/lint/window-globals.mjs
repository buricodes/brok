import fs from 'node:fs';
import path from 'node:path';
import * as espree from 'espree';

const SCRIPT_TAG = /<script src="(?:\/brok\/)?([\w./-]+\.js)"/g;

function namesIn(pattern) {
  if (!pattern) return [];
  if (pattern.type === 'Identifier') return [pattern.name];
  if (pattern.type === 'ObjectPattern')
    return pattern.properties.flatMap(each => namesIn(each.value || each.argument));
  if (pattern.type === 'ArrayPattern') return pattern.elements.flatMap(namesIn);
  if (pattern.type === 'AssignmentPattern') return namesIn(pattern.left);
  return [];
}

function declaredBy(statement) {
  if (statement.type === 'VariableDeclaration')
    return statement.declarations.flatMap(each => namesIn(each.id));
  if (statement.type === 'FunctionDeclaration' || statement.type === 'ClassDeclaration')
    return [statement.id.name];
  return [];
}

export function sharedNames(file) {
  const code = fs.readFileSync(file, 'utf8');
  const { body } = espree.parse(code, { ecmaVersion: 'latest', sourceType: 'script' });
  const onWindow = [...code.matchAll(/\bwindow\.(\w+) \??\??=(?!=)/g)].map(match => match[1]);
  return [...body.flatMap(declaredBy), ...onWindow];
}

export function globalsOfPage(page) {
  const folder = path.dirname(page);
  const scripts = [...fs.readFileSync(page, 'utf8').matchAll(SCRIPT_TAG)].map(match =>
    path.join(folder, match[1]),
  );
  const found = scripts.filter(file => fs.existsSync(file) && !file.endsWith('mermaid.js'));
  return Object.fromEntries(found.flatMap(sharedNames).map(name => [name, 'writable']));
}
