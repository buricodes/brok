import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startBrok } from '../helpers/brok.mjs';
import { act, FAKE_CLAUDE, lastCard, toolsOf } from '../helpers/bot-tools.mjs';

const skip = process.platform === 'darwin' ? false : 'Messages is only on a Mac';
let brok;
let nova;

before(async () => {
  if (skip) return;
  brok = await startBrok(9614, undefined, { BROK_CLAUDE: FAKE_CLAUDE });
  nova = await toolsOf(brok, 'nova');
});
after(() => brok?.stop());

const card = () => lastCard(brok, 'nova', 'imessage-draft');
const draft = async input => {
  await nova.call('draft_imessage', input);
  return card();
};

test('a text message becomes a draft the user can change', { skip }, async () => {
  const row = await draft({ to: '+440000000000', recipient_name: 'Ada', body: 'On my way' });
  assert.match(row.id, /^imsg_/);
  assert.equal(row.kind, 'send-message');
  assert.equal(row.draftSendState, 'editable');
  assert.deepEqual(row.message, {
    type: 'imessage-draft',
    draft: { body: 'On my way', to: '+440000000000', recipientName: 'Ada' },
  });
});

test('a draft leaves out what was not given', { skip }, async () => {
  const row = await draft({ body: 'Hello' });
  assert.deepEqual(row.message.draft, { body: 'Hello' });
});

test('nothing is sent without somebody to send it to', { skip }, async () => {
  const { id } = await draft({ body: 'Hello' });
  assert.deepEqual(await act(brok, 'draft-send', { agentId: 'nova', entryId: id }), {
    accepted: false,
    refusal: { message: 'No recipient for this message.' },
  });
  const row = await card();
  assert.equal(row.draftSendState, 'editable');
  assert.equal(row.draftSendError, 'chat-not-found');
});

test('a draft that is gone cannot be sent', { skip }, async () => {
  assert.deepEqual(await act(brok, 'draft-send', { agentId: 'nova', entryId: 'imsg_gone' }), {
    accepted: false,
    refusal: { message: 'This draft is no longer available.' },
  });
});

test('a draft can be thrown away', { skip }, async () => {
  const { id } = await draft({ body: 'Never mind' });
  assert.deepEqual(await act(brok, 'draft-discard', { agentId: 'nova', entryId: id }), { accepted: true });
  assert.equal((await card()).draftSendState, 'discarded');
});

test('this Mac is the sender', { skip }, async () => {
  const answer = await brok.post('/rpc/BotService/GetIMessageDraftSender');
  assert.deepEqual(await answer.json(), {
    ready: true,
    machineId: 'local',
    machineLabel: 'This Mac',
    reason: '',
  });
});
