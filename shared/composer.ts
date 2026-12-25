import { z } from 'zod';

export const uploadPlaceSchema = z.looseObject({
  token: z.string(),
  url: z.string().regex(/^http:\/\/127\.0\.0\.1:\d+\/upload\/\w+$/),
});
export const uploadedSchema = z.looseObject({ path: z.string().min(1) });

export const addedFolderSchema = z.looseObject({
  path: z.string().min(1),
  name: z.string(),
  folder: z.boolean().optional(),
  items: z.number().optional(),
});

export const spotSchema = z.looseObject({
  cancelled: z.boolean().nullish(),
  app: z.string().nullish(),
  role: z.string().nullish(),
  label: z.string().nullish(),
  icon: z.string().nullish(),
});
export type Spot = z.infer<typeof spotSchema>;

export const tidiedSchema = z.looseObject({ text: z.string().nullish() });
export const languageSwitchSchema = z.looseObject({
  switched: z.boolean().nullish(),
  message: z.string().nullish(),
});
export const learnedSchema = z.looseObject({ learned: z.array(z.string()).nullish() });
