import type { Choice } from '../modules/models/types.ts';
import type { SavedAudio } from '../modules/voice/types.ts';
import type { MediaSettings } from '../modules/media/types.ts';
import type { StoredServer } from '../modules/plugins/index.ts';

export interface SavedConfig {
  agentMode?: string;
  apiProvider?: string;
  apiModel?: string;
  apiBaseUrl?: string;
  audio?: SavedAudio;
  botModel?: string;
  boxes?: boolean;
  boxMax?: number | null;
  claudeConfigDir?: string;
  deepgramSpeed?: number;
  deepgramVoice?: string;
  dictationLanguage?: string;
  freshBots?: string[];
  macModel?: string;
  macRules?: string;
  macSpeed?: string;
  maxParallel?: number;
  mcpServers?: Record<string, StoredServer>;
  media?: MediaSettings;
  planOut?: string;
  planOutKeyModel?: string;
  planOutModel?: string;
  routineBrain?: Choice | null;
  serverModels?: string[];
  serverUrl?: string;
  setupDone?: boolean;
  spikeOff?: boolean;
  subscriptionKind?: string;
  talkLanguage?: string;
  talkVoice?: string;
  useChrome?: boolean;
}

export type SecretName = 'apiKey' | 'deepgramKey' | 'serverKey';
export type Config = SavedConfig & Partial<Record<SecretName, string>>;
