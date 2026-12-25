import { z } from 'zod';

const chosenDeviceSchema = z.object({
  name: z.string(),
  usual: z.string().optional(),
});

export const audioChoicesSchema = z.object({
  mic: chosenDeviceSchema.nullable(),
  speaker: chosenDeviceSchema.nullable(),
  follow: z.boolean(),
  quiet: z.boolean(),
  writes: z.boolean(),
  talks: z.boolean(),
  mac: z.boolean(),
});
export type AudioChoices = z.infer<typeof audioChoicesSchema>;

const sideSchema = z.object({ level: z.number().nullish(), muted: z.boolean().optional() });

export const audioDevicesSchema = z.object({
  devices: z.array(
    z.object({
      name: z.string(),
      kind: z.string(),
      mic: sideSchema.optional(),
      speaker: sideSchema.optional(),
    }),
  ),
});
export const audioLevelSchema = z.object({ ok: z.boolean() });
export const audioServiceSchema = z.object({ service: z.string().nullish() });
