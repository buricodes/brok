import { DRIVER_TOOLS } from '../driverTools.ts';
import { SYSTEM } from '../instructions.ts';

const described = DRIVER_TOOLS.map(
  ({ name, description, inputSchema }) => `${name}: ${description}\n${JSON.stringify(inputSchema)}`,
).join('\n\n');

export const PLAN_SYSTEM = `${SYSTEM}

How to answer: you have no tools to call here. Every answer is exactly one JSON object and nothing else, no words around it and no code fence. It is the input of either act or finish, never both, and it follows that schema exactly. Every step has a "kind".
act looks like this: {"doing":"Searching the shop","steps":[{"kind":"focus","n":3},{"kind":"type","text":"green tea","replace":true},{"kind":"key","keys":"return"}]}
act that ends the job: {"doing":"Closing Notes","endsWith":"Notes is closed.","steps":[{"kind":"quit","app":"Notes"}]}
finish looks like this: {"done":true,"report":"The price is £4.20."}

${described}`;
