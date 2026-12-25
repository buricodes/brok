import { z } from 'zod';

const speedSchema = z.enum(['careful', 'normal', 'fast']);
export type MacSpeed = z.infer<typeof speedSchema>;

const boxesSchema = z.object({
  enabled: z.boolean(),
  dockerRunning: z.boolean(),
  imageReady: z.boolean(),
  build: z.string(),
  budget: z.object({ freeDisk: z.number(), auto: z.number(), picked: z.boolean(), max: z.number() }),
});
export type BotComputers = z.infer<typeof boxesSchema>;

export const savedComputerSchema = z.object({
  machine: z.object({
    chip: z.string(),
    cores: z.number(),
    memGB: z.number(),
    suggestedParallel: z.number(),
  }),
  maxParallel: z.number(),
  useChrome: z.boolean(),
  mac: z.object({ speed: speedSchema, rules: z.string() }),
});
export const computerSchema = savedComputerSchema.extend({ box: boxesSchema });
export type Computer = z.infer<typeof computerSchema>;

export const permissionsSchema = z.record(z.string(), z.string());
export type Permissions = z.infer<typeof permissionsSchema>;

export const macSwitchesSchema = z.object({ rightClick: z.boolean(), dayTracking: z.boolean() });
export type MacSwitches = z.infer<typeof macSwitchesSchema>;
