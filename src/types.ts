export type FishModel = "s2.1-pro-free" | "s3-pro-free" | "s3-pro";

export interface Env {
  FISH_API_KEY: string;
  MCP_AUTH_TOKEN?: string;
  AUDIO_CACHE?: KVNamespace;
}

export interface VoiceProfile {
  id: string;
  referenceId: string;
  character: string;
  aliases: string[];
  requiredLanguage: "ja" | "zh" | "en";
  languageLabel: string;
  personaHint: string;
  sampleText: string;
  defaultModel?: FishModel;
  backgroundImageUrl?: string;
  themeColor?: string;
}

export interface RuntimeConfig {
  defaultModel: FishModel;
  allowModelOverride: boolean;
  audioTtlSeconds: number;
  voices: VoiceProfile[];
  updatedAt?: string;
}

export interface StoredAudioMeta {
  id: string;
  voice: string;
  character: string;
  language: string;
  spokenText: string;
  translation?: string;
  model: string;
  createdAt: string;
  sizeBytes: number;
  ttlSeconds?: number;
}
