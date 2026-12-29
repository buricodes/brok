import test from 'node:test';
import assert from 'node:assert/strict';
import { setEngineStage } from './stage.mjs';

process.env.BROK_TIDY_MS = '300';
const { db, Engine, heard, shownIn, quiet, until } = await setEngineStage({
  bots: { swap: { name: 'Swap', sessionId: 'session-9' } },
  config: { freshBots: ['swap'] },
});
const Transcript = await import('../../backend/src/lib/transcript.ts');
const { workingBots } = await import('../../backend/src/modules/notch/working.ts');
const bot = db.agents.swap;
const texts = () => shownIn('swap').map(({ text = '' }) => text);
const talk = async text => {
  Engine.sendUserMessage('swap', text, null, { fromUser: true });
  await quiet();
};

test('a long chat is tidied up only once it is quiet, and nobody sees it as work', async () => {
  await talk('scene:heavy');
  await talk('scene:heavy again');
  assert.deepEqual(Engine.runningIds(), []);
  assert.equal(bot.handoverTriedAt, undefined);
  await until(() => Engine.isTidying('swap'), 'it tidies up');
  assert.deepEqual(workingBots(Date.now()), []);
  assert.equal(Transcript.isLive('swap'), false);
  await quiet();
  assert.match(texts().at(-1), /carried on in a lighter session/);
});

test('a message from the user comes first', async () => {
  delete bot.handoverTriedAt;
  bot.sessionId = 'session-10';
  const [before, read] = [texts().length, heard().length];
  await talk('scene:heavy');
  await until(() => Engine.isTidying('swap'), 'it tidies up');
  Engine.sendUserMessage('swap', 'scene:hello urgent', null, { fromUser: true });
  await until(
    () =>
      heard()
        .slice(read)
        .some(text => text.includes('urgent')),
    'it is read',
  );
  await quiet();
  assert.ok(
    !texts()
      .slice(before)
      .some(text => /lighter session|error|exited/.test(text)),
  );
  assert.equal(shownIn('swap').at(-1).role, 'assistant');
});
