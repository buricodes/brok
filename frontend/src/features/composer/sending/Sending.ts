import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import { isMention, isUploading, type ComposerTools, type Thing } from '../composer.ts';
import type { Dictation } from '../dictation/Dictation.ts';
import type { MessageField } from '../field/MessageField.ts';
import type { Things } from '../things/Things.ts';
import { messageOf } from './message.ts';

interface SendingParts {
  tools: ComposerTools;
  things: Things;
  dictation: Dictation;
  field: () => MessageField;
  onChange: () => void;
}

export class Sending {
  #parts: SendingParts;
  #isFinishing = false;

  constructor(parts: SendingParts) {
    this.#parts = parts;
  }

  send = async () => {
    const { dictation, tools } = this.#parts;
    if (this.#isFinishing) return;
    if (!dictation.active()) return this.#sendNow();
    this.#isFinishing = true;
    const botId = tools.openedBot();
    try {
      const isWritten = await dictation.stop();
      if (isWritten && tools.openedBot() === botId && tools.isChatOpen()) return await this.#sendNow();
    } finally {
      this.#isFinishing = false;
    }
  };

  async #sendNow() {
    const { tools, things, dictation, field } = this.#parts;
    const botId = tools.openedBot();
    const words = field().words.trim();
    const given = things.shown;
    if (!words && given.every(isMention)) return void (await this.#stopWork(botId));
    if (given.some(isUploading))
      return void tools.onNote('Your files are still being added. Send again in a moment.');
    dictation.sent(words);
    this.#empty();
    try {
      await callBrok('send', messageOf(botId, words, given), doneSchema);
      things.forget(given);
      return true;
    } catch (problem) {
      tools.onNote(wordsOf(problem));
      this.#giveBack(botId, words, given);
      return false;
    }
  }

  async #stopWork(agentId: string) {
    const { tools } = this.#parts;
    if (!tools.isWorking()) return;
    await callBrok('interrupt', { agentId }, doneSchema).catch(problem => tools.onNote(wordsOf(problem)));
  }

  #empty() {
    const { tools, things, field, onChange } = this.#parts;
    field().words = '';
    tools.saveDraft();
    things.clear();
    onChange();
  }

  #giveBack(botId: string, words: string, given: Thing[]) {
    const { tools, things, dictation, field, onChange } = this.#parts;
    things.giveBack(botId, given);
    if (!words) return;
    if (tools.openedBot() !== botId) return tools.keepDraftFor(botId, words);
    if (dictation.active()) return dictation.addBefore(words);
    const typed = field().words;
    field().words = typed.trim() ? `${words}\n${typed}` : words;
    tools.saveDraft();
    onChange();
  }
}
