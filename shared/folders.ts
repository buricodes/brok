import { z } from 'zod';

export interface WorkCard {
  folderId: string;
  folder: string;
  before: string;
  after: string;
  title: string;
  files: number;
  tookMs: number;
  pictureBefore?: string;
  pictureAfter?: string;
  isUndone?: boolean;
  isOld?: boolean;
  isPicturing?: boolean;
}

export interface FreelyCard {
  folderId: string;
  folder: string;
  asked: string[];
  isOn: boolean;
}

export const folderSchema = z.object({ agentId: z.string(), folderId: z.string() });
export const goToSchema = folderSchema.extend({ lookId: z.string(), isSure: z.boolean().optional() });
export const freelySchema = folderSchema.extend({ isOn: z.boolean() });

const lookSchema = z.object({
  id: z.string(),
  at: z.number(),
  title: z.string(),
  picture: z.string(),
  files: z.number(),
});
export type FolderLook = z.infer<typeof lookSchema>;
export const looksSchema = z.object({ now: z.string(), looks: z.array(lookSchema) });
export const wentSchema = z.object({ needsYes: z.string().optional() });

const freeFolderSchema = z.object({
  folderId: z.string(),
  folder: z.string(),
  place: z.string(),
  botId: z.string(),
});
export type FreeFolder = z.infer<typeof freeFolderSchema>;
export const freeFoldersSchema = z.object({ folders: z.array(freeFolderSchema) });
