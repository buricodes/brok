import { endedTalkSchema } from '../../../shared/talks.ts';
import { OK, Refusal } from '../../lib/reply.ts';
import { ended } from './index.ts';

export const open = {};
export const posts = {
  '/brok/talk/ended': ({ input }: { input: unknown }) => {
    const { data } = endedTalkSchema.safeParse(input);
    if (!data) throw new Refusal('Brok did not understand that talk');
    ended(data).catch(problem => console.error('talk note', problem));
    return OK;
  },
};
