import type { FishModel } from "./types";

export type { FishModel } from "./types";

export interface FishVoiceInfo {
  id: string;
  title?: string;
  description?: string;
  languages?: string[];
  tags?: string[];
  default_text?: string;
}

export async function synthesizeFishAudio(options: {
  apiKey: string;
  text: string;
  referenceId: string;
  model: FishModel;
}): Promise<ArrayBuffer> {
  const response = await fetch("https://api.fish.audio/v1/tts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${options.apiKey}`,
      "Content-Type": "application/json",
      model: options.model,
    },
    body: JSON.stringify({
      text: options.text,
      reference_id: options.referenceId,
      format: "mp3",
    }),
  });

  if (!response.ok) {
    const bodyText = await response.text();
    let detail = bodyText.slice(0, 500);
    try {
      const parsed = JSON.parse(bodyText) as { message?: unknown; error?: unknown; detail?: unknown };
      detail = String(parsed.message ?? parsed.error ?? parsed.detail ?? detail);
    } catch {
      // Keep the plain-text response.
    }
    throw new Error(`Fish Audio TTS failed with HTTP ${response.status}: ${detail || response.statusText}`);
  }

  return response.arrayBuffer();
}

export async function fetchFishVoiceInfo(options: {
  apiKey?: string;
  referenceId: string;
}): Promise<FishVoiceInfo> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.apiKey) {
    headers.Authorization = `Bearer ${options.apiKey}`;
  }

  const response = await fetch(`https://api.fish.audio/model/${options.referenceId}`, { headers });
  if (!response.ok) {
    const bodyText = await response.text();
    throw new Error(`Fish Audio voice lookup failed with HTTP ${response.status}: ${bodyText.slice(0, 500)}`);
  }

  const data = (await response.json()) as Record<string, unknown>;
  return {
    id: String(data._id ?? data.id ?? options.referenceId),
    title: typeof data.title === "string" ? data.title : undefined,
    description: typeof data.description === "string" ? data.description : undefined,
    languages: Array.isArray(data.languages) ? data.languages.map(String) : undefined,
    tags: Array.isArray(data.tags) ? data.tags.map(String) : undefined,
    default_text: typeof data.default_text === "string" ? data.default_text : undefined,
  };
}

export function extractFishVoiceId(input: string): string {
  const trimmed = input.trim();
  const direct = trimmed.match(/^[a-fA-F0-9]{32}$/);
  if (direct) {
    return trimmed.toLowerCase();
  }

  const urlMatch = trimmed.match(/(?:fish\.audio\/m\/|\/model\/|^)([a-fA-F0-9]{32})(?:[/?#].*)?$/u);
  if (urlMatch) {
    return urlMatch[1].toLowerCase();
  }

  throw new Error("Could not extract a Fish Audio voice ID. Provide a 32-character hexadecimal ID or a URL like https://fish.audio/m/<id>.");
}
