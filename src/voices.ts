import type { FishModel, VoiceProfile } from "./types";

export const DEFAULT_VOICES: readonly VoiceProfile[] = [
  {
    id: "kurumi",
    referenceId: "68eb6e0954a44834b10d9f48034845e1",
    character: "时崎狂三 (Kurumi Tokisaki)",
    aliases: ["时崎狂三", "狂三", "Kurumi", "Kurumi Tokisaki"],
    requiredLanguage: "ja",
    languageLabel: "Japanese (日本語)",
    personaHint:
      "必须使用自然日语并贴合时崎狂三大小姐敬语人设（如「あら」「〜ですわ」「〜の」「キッヒヒヒ」），严禁直接传中文给该声线。",
    sampleText:
      "あら、素敵な出会いですわね。私と少し遊んでみませんか？ご心配なく、痛くはありませんわ・・・多分。キッヒヒヒ！",
    defaultModel: "s2.1-pro-free",
    themeColor: "#A6264E",
  },
] as const;

export const VOICES = DEFAULT_VOICES;

export function findVoice(voices: readonly VoiceProfile[], query: string): VoiceProfile | undefined {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return undefined;
  return voices.find(
    (voice) =>
      voice.id.toLowerCase() === normalized ||
      voice.aliases.some((alias) => alias.trim().toLowerCase() === normalized),
  );
}

export function getVoiceById(id: string): VoiceProfile | undefined {
  return findVoice(DEFAULT_VOICES, id);
}

export function buildVoiceEnumDescription(
  voices: readonly VoiceProfile[],
  globalDefaultModel: FishModel,
): string {
  return voices
    .map(
      (voice) =>
        `${voice.id}: ${voice.character}; aliases: ${voice.aliases.join(", ") || "(none)"}; required language: ${voice.requiredLanguage} (${voice.languageLabel}); effective default model: ${voice.defaultModel ?? globalDefaultModel}. ${voice.personaHint}`,
    )
    .join("\n");
}
