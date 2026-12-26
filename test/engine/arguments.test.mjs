import test from 'node:test';
import assert from 'node:assert/strict';
import { useSandbox } from '../helpers/sandbox.mjs';

const box = useSandbox();
box.writeDatabase({ agents: { nova: { id: 'nova', name: 'Nova', kind: 1, blockedTools: ['WebFetch'] } } });
const { db } = await import('../../backend/src/lib/store.ts');
await import('../../backend/src/modules/engine/index.ts');
const { claudeArguments } = await import('../../backend/src/modules/engine/claude/command.ts');

const agent = db.agents.nova;
const brain = { lane: 'plan', model: 'opus' };
const given = claudeArguments({ agent, brain, hasComputer: false, fresh: false });

test('a Bot is never offered the tools that run code outside the page', () => {
  const start = given.indexOf('--disallowedTools') + 1;
  assert.deepEqual(given.slice(start, start + 3), [
    'mcp__browser__browser_run_code',
    'mcp__browser__browser_run_code_unsafe',
    'WebFetch',
  ]);
});
