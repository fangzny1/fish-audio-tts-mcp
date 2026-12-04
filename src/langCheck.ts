type RequiredLanguage = "ja" | "zh" | "en";

type LanguageValidation = { ok: true } | { ok: false; reason: string };

const CONTROL_TAG_PATTERN = /\[[^\]\r\n]{1,40}\]|\((?:whisper|softly|loudly|laughing|sighing)\)/giu;
const KANA_PATTERN = /[\u3040-\u309F\u30A0-\u30FF]/u;
const CJK_PATTERN = /[\u4E00-\u9FFF]/u;
const LATIN_PATTERN = /[A-Za-z]/u;

function stripControlTags(text: string): string {
  return text.replace(CONTROL_TAG_PATTERN, " ");
}

function countMatches(text: string, pattern: RegExp): number {
  return text.match(pattern)?.length ?? 0;
}

export function validateSpokenLanguage(
  text: string,
  requiredLanguage: RequiredLanguage,
  character: string,
): LanguageValidation {
  const cleaned = stripControlTags(text);

  if (requiredLanguage === "ja") {
    if (KANA_PATTERN.test(cleaned)) {
      return { ok: true };
    }
    return {
      ok: false,
      reason: `Voice '${character}' requires Japanese (ja) text containing Hiragana/Katakana, but the provided spoken_text does not appear to be Japanese (for example, it looks like Chinese or English). Please rewrite spoken_text into natural Japanese matching the character's persona and call speak again.`,
    };
  }

  if (requiredLanguage === "zh") {
    if (!CJK_PATTERN.test(cleaned)) {
      return {
        ok: false,
        reason: `Voice '${character}' requires Chinese (zh) text containing Chinese characters, but the provided spoken_text does not appear to be Chinese. Please rewrite spoken_text into natural Chinese and call speak again.`,
      };
    }
    if (KANA_PATTERN.test(cleaned)) {
      return {
        ok: false,
        reason: `Voice '${character}' requires Chinese (zh), but the provided spoken_text contains Japanese kana. Please rewrite spoken_text into natural Chinese without Japanese kana and call speak again.`,
      };
    }
    return { ok: true };
  }

  if (!LATIN_PATTERN.test(cleaned)) {
    return {
      ok: false,
      reason: `Voice '${character}' requires English (en) text containing Latin letters, but the provided spoken_text does not appear to be English. Please rewrite spoken_text into natural English and call speak again.`,
    };
  }

  const letters = countMatches(cleaned, /[A-Za-z]/gu);
  const cjkIdeographs = countMatches(cleaned, /[\u4E00-\u9FFF]/gu);
  const kana = countMatches(cleaned, /[\u3040-\u309F\u30A0-\u30FF]/gu);
  if (cjkIdeographs + kana > letters) {
    return {
      ok: false,
      reason: `Voice '${character}' requires English (en), but the provided spoken_text is predominantly CJK/Japanese. Please rewrite spoken_text into natural English and call speak again.`,
    };
  }

  return { ok: true };
}
