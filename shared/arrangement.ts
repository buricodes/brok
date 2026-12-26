import { z } from 'zod';

const GROUP_NAME_LENGTH = 24;

const botGroupSchema = z.object({
  id: z.string(),
  name: z.string(),
  botIds: z.array(z.string()),
  isClosed: z.boolean(),
});
export type BotGroup = z.infer<typeof botGroupSchema>;

export const arrangementSchema = z.object({ pins: z.array(z.string()), groups: z.array(botGroupSchema) });
export type Arrangement = z.infer<typeof arrangementSchema>;

const groupNameSchema = z.string().trim().min(1).max(GROUP_NAME_LENGTH);

export const botPlaceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('top'), before: z.string().optional() }),
  z.object({ kind: z.literal('list') }),
  z.object({ kind: z.literal('group'), groupId: z.string() }),
  z.object({ kind: z.literal('new-group'), name: groupNameSchema }),
]);
export type BotPlace = z.infer<typeof botPlaceSchema>;

export const placeBotSchema = z.object({ botId: z.string(), place: botPlaceSchema });
export const foldGroupSchema = z.object({ groupId: z.string(), isClosed: z.boolean() });
export const nameGroupSchema = z.object({ groupId: z.string(), name: groupNameSchema });
export const oneGroupSchema = z.object({ groupId: z.string() });
export const LONGEST_GROUP_NAME = GROUP_NAME_LENGTH;
