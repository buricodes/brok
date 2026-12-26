import {
  foldGroupSchema,
  nameGroupSchema,
  oneGroupSchema,
  placeBotSchema,
} from '../../../../shared/arrangement.ts';
import { Arrangement } from '../../../modules/bots/index.ts';
import { readInput } from '../input.ts';

export const ARRANGEMENT = {
  'bot-place': (input: unknown) => {
    const { botId, place } = readInput(placeBotSchema, input);
    return Arrangement.put(botId, place);
  },
  'group-fold': (input: unknown) => {
    const { groupId, isClosed } = readInput(foldGroupSchema, input);
    return Arrangement.fold(groupId, isClosed);
  },
  'group-name': (input: unknown) => {
    const { groupId, name } = readInput(nameGroupSchema, input);
    return Arrangement.rename(groupId, name);
  },
  'group-apart': (input: unknown) => Arrangement.takeApart(readInput(oneGroupSchema, input).groupId),
};
