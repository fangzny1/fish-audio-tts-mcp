import type { Env, FishModel, RuntimeConfig, VoiceProfile } from "./types";
import { DEFAULT_VOICES } from "./voices";

const RUNTIME_CONFIG_KEY = "config:runtime";
const MODELS: readonly FishModel[] = ["s2.1-pro-free", "s3-pro-free", "s3-pro"];
const LANGUAGES = new Set(["ja", "zh", "en"]);
const VOICE_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const REFERENCE_ID_PATTERN = /^[a-fA-F0-9]{32}$/;
const THEME_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const BACKGROUND_URL_PATTERN = /^(https?:\/\/[^\s"'()\;]+|\/bg\/[^\s"'()\;]+)$/;

let memoryConfig: RuntimeConfig | undefined;

function cloneDefaultConfig(): RuntimeConfig {
  return {
    defaultModel: "s2.1-pro-free",
    allowModelOverride: true,
    audioTtlSeconds: 3600,
    voices: DEFAULT_VOICES.map((voice) => ({ ...voice, aliases: [...voice.aliases] })),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${field} must be a non-empty string`);
  }
  return value.trim();
}

function normalizeModel(value: unknown, field: string): FishModel {
  if (typeof value !== "string" || !MODELS.includes(value as FishModel)) {
    throw new Error(`${field} must be one of: ${MODELS.join(", ")}`);
  }
  return value as FishModel;
}

function normalizeVoice(input: unknown, index: number): VoiceProfile {
  if (!isRecord(input)) {
    throw new Error(`voices[${index}] must be an object`);
  }

  const id = requiredString(input.id, `voices[${index}].id`);
  if (!VOICE_ID_PATTERN.test(id)) {
    throw new Error(`voices[${index}].id '${id}' must be a lowercase slug matching /^[a-z0-9][a-z0-9_-]{0,39}$/`);
  }

  const referenceId = requiredString(input.referenceId, `voices[${index}].referenceId`);
  if (!REFERENCE_ID_PATTERN.test(referenceId)) {
    throw new Error(`voices[${index}].referenceId must be a 32-character hexadecimal Fish Audio voice ID`);
  }

  if (!Array.isArray(input.aliases) || input.aliases.some((alias) => typeof alias !== "string")) {
    throw new Error(`voices[${index}].aliases must be an array of strings`);
  }

  const requiredLanguage = requiredString(input.requiredLanguage, `voices[${index}].requiredLanguage`);
  if (!LANGUAGES.has(requiredLanguage)) {
    throw new Error(`voices[${index}].requiredLanguage must be one of: ja, zh, en`);
  }

  const voice: VoiceProfile = {
    id,
    referenceId: referenceId.toLowerCase(),
    character: requiredString(input.character, `voices[${index}].character`),
    aliases: input.aliases.map((alias) => String(alias).trim()).filter(Boolean),
    requiredLanguage: requiredLanguage as VoiceProfile["requiredLanguage"],
    languageLabel: requiredString(input.languageLabel, `voices[${index}].languageLabel`),
    personaHint: requiredString(input.personaHint, `voices[${index}].personaHint`),
    sampleText: requiredString(input.sampleText, `voices[${index}].sampleText`),
  };

  if (input.defaultModel !== undefined && input.defaultModel !== null && input.defaultModel !== "") {
    voice.defaultModel = normalizeModel(input.defaultModel, `voices[${index}].defaultModel`);
  }

  if (input.themeColor !== undefined && input.themeColor !== null && input.themeColor !== "") {
    if (typeof input.themeColor !== "string" || !THEME_COLOR_PATTERN.test(input.themeColor)) {
      throw new Error(`voices[${index}].themeColor must be a hex color like #A6264E`);
    }
    voice.themeColor = input.themeColor;
  }

  if (input.backgroundImageUrl !== undefined && input.backgroundImageUrl !== null && input.backgroundImageUrl !== "") {
    if (typeof input.backgroundImageUrl !== "string" || !BACKGROUND_URL_PATTERN.test(input.backgroundImageUrl)) {
      throw new Error(`voices[${index}].backgroundImageUrl must be an http(s) URL or /bg/... path`);
    }
    voice.backgroundImageUrl = input.backgroundImageUrl;
  }

  return voice;
}

export function validateAndNormalizeConfig(input: unknown): RuntimeConfig {
  if (!isRecord(input)) {
    throw new Error("config must be an object");
  }

  const defaultModel = normalizeModel(input.defaultModel, "defaultModel");
  if (typeof input.allowModelOverride !== "boolean") {
    throw new Error("allowModelOverride must be a boolean");
  }
  if (!Array.isArray(input.voices) || input.voices.length === 0) {
    throw new Error("voices must be a non-empty array");
  }

  let audioTtlSeconds = 3600;
  if (input.audioTtlSeconds !== undefined && input.audioTtlSeconds !== null) {
    const value = input.audioTtlSeconds;
    if (typeof value !== "number" || !Number.isInteger(value) || !(value === 0 || (value >= 60 && value <= 31536000))) {
      throw new Error("audioTtlSeconds must be 0 for permanent retention or an integer between 60 and 31536000 seconds");
    }
    audioTtlSeconds = value;
  }

  const voices = input.voices.map((voice, index) => normalizeVoice(voice, index));
  const seen = new Set<string>();
  for (const voice of voices) {
    if (seen.has(voice.id)) {
      throw new Error(`duplicate voice id '${voice.id}'`);
    }
    seen.add(voice.id);
  }

  return {
    defaultModel,
    allowModelOverride: input.allowModelOverride,
    audioTtlSeconds,
    voices,
    ...(typeof input.updatedAt === "string" ? { updatedAt: input.updatedAt } : {}),
  };
}

export async function getRuntimeConfig(env: Env): Promise<RuntimeConfig> {
  if (env.AUDIO_CACHE) {
    const raw = await env.AUDIO_CACHE.get(RUNTIME_CONFIG_KEY, { type: "text" });
    if (raw) {
      try {
        return validateAndNormalizeConfig(JSON.parse(raw));
      } catch {
        return cloneDefaultConfig();
      }
    }
  }

  if (memoryConfig) {
    return validateAndNormalizeConfig(memoryConfig);
  }

  return cloneDefaultConfig();
}

export async function saveRuntimeConfig(env: Env, input: unknown): Promise<RuntimeConfig> {
  const config = validateAndNormalizeConfig(input);
  config.updatedAt = new Date().toISOString();
  memoryConfig = validateAndNormalizeConfig(config);
  if (env.AUDIO_CACHE) {
    await env.AUDIO_CACHE.put(RUNTIME_CONFIG_KEY, JSON.stringify(config));
  }
  return config;
}

export async function resetRuntimeConfig(env: Env): Promise<RuntimeConfig> {
  memoryConfig = undefined;
  if (env.AUDIO_CACHE) {
    await env.AUDIO_CACHE.delete(RUNTIME_CONFIG_KEY);
  }
  return cloneDefaultConfig();
}
