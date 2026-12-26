import { allowLineSchema, oneLineSchema, saveLineSchema } from '../../../../../shared/aboutYou.ts';
import * as AboutYou from '../../../modules/aboutYou/index.ts';
import { readInput } from '../input.ts';

export const ABOUT_YOU = {
  'about-you': () => AboutYou.state(),
  'about-write'(input: unknown) {
    const { id, ...words } = readInput(saveLineSchema, input);
    AboutYou.writeLine(id, words);
    return AboutYou.state();
  },
  'about-allow'(input: unknown) {
    const { id, bot, isAllowed } = readInput(allowLineSchema, input);
    AboutYou.allowBot(id, bot, isAllowed);
    return AboutYou.state();
  },
  'about-add'() {
    AboutYou.addLine();
    return AboutYou.state();
  },
  'about-remove'(input: unknown) {
    AboutYou.removeLine(readInput(oneLineSchema, input).id);
    return AboutYou.state();
  },
  async 'about-contacts'() {
    const added = await AboutYou.takeFromContacts();
    return { ...AboutYou.state(), added };
  },
};
