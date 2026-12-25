import { rid } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import * as Approvals from '../../approvals/index.ts';
import { Rules } from '../../approvals/index.ts';
import { findFile } from '../access.ts';
import { linkOf } from '../kinds.ts';
import type { ChangeAsk, ChangeRequest, GoogleFile } from '../types.ts';
import { drawChange, planChange } from './kinds.ts';
import type { OpenChange } from './open.ts';
import { replaceOlder, waitForAnswer } from './open.ts';
import { save } from './save.ts';

const LONGEST_REASON = 240;

const ruleFor = (botId: string, file: GoogleFile, { cells, replace, append }: ChangeRequest) =>
  Rules.check(botId, 'mcp__google__change', { file: file.name, cells, replace, append }, {
    app: { name: 'Google', does: `change ${file.name}`, reads: false },
    safe: false,
  } as object);

async function mustAsk(botId: string, file: GoogleFile, request: ChangeRequest) {
  if (file.mode === 'read')
    throw new Error(`The user lets you only read ${file.name}. Do not try another way.`);
  if (Approvals.readOnly())
    throw new Error(
      'Brok is in read-only mode. Ask the user to switch approvals to Auto-review or Run everything.',
    );
  const rule = await ruleFor(botId, file, request);
  if (rule?.level === 'never')
    throw new Error(
      `The user has a rule against this: ${Rules.sentence(rule.rule)}. Do not try another way.`,
    );
  return rule?.level === 'ask';
}

export async function change(botId: string, request: ChangeRequest): Promise<string> {
  const file = findFile(botId, request.file);
  const hasAskRule = await mustAsk(botId, file, request);
  const plan = await planChange(file, request);
  const picture = await drawChange(file, plan);
  const isFree = file.mode === 'free' && !plan.risky && !hasAskRule;
  const id = rid('gc_');
  replaceOlder(botId, file);
  const ask: ChangeAsk = {
    status: isFree ? 'saving' : 'ask',
    file: file.id,
    name: file.name,
    kind: file.kind,
    link: linkOf(file),
    why: String(request.why || '')
      .trim()
      .slice(0, LONGEST_REASON),
    risky: plan.risky || false,
    fault: '',
    auto: isFree,
    ...picture,
  };
  const message = { type: 'gfile-change', ask: { ...ask } };
  const row = Transcript.append(botId, { id, kind: 'send-message', message });
  return new Promise(answer => {
    const opened: OpenChange = { id, botId, row, ask, file, request, plan, answer };
    if (isFree) save(opened);
    else waitForAnswer(opened);
  });
}
