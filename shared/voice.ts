import { z } from 'zod';

export const voiceStatusSchema = z.object({
  voice: z.object({ deepgram: z.boolean(), voiceId: z.string().nullable(), speed: z.number().optional() }),
});
export type VoiceStatus = z.infer<typeof voiceStatusSchema>;

const voiceSchema = z.object({ id: z.string(), name: z.string(), accent: z.string() });
export type Voice = z.infer<typeof voiceSchema>;
export const voicesSchema = z.object({ voices: z.array(voiceSchema) });

const writingStyleSchema = z.enum(['very casual', 'casual', 'formal']);
export type WritingStyle = z.infer<typeof writingStyleSchema>;

export const dictationSchema = z.object({
  polish: z.boolean(),
  sounds: z.boolean(),
  styles: z.object({ messages: writingStyleSchema, email: writingStyleSchema }),
});
export type Dictation = z.infer<typeof dictationSchema>;
