import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import * as z from "zod/v4";
import { extractFishVoiceId, fetchFishVoiceInfo, synthesizeFishAudio } from "./fish";
import { validateSpokenLanguage } from "./langCheck";
import { saveAudio } from "./storage";
import type { Env, RuntimeConfig, StoredAudioMeta } from "./types";
import { MCP_APP_MIME_TYPE, MCP_APP_PLAYER_URI, renderMcpAppPlayerHtml } from "./ui";
import { buildVoiceEnumDescription, findVoice } from "./voices";

const MAX_INLINE_AUDIO_BYTES = 512 * 1024;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function errorResult(error: unknown) {
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: error instanceof Error ? error.message : String(error),
      },
    ],
  };
}

export function createMcpServer(env: Env, origin: string, config: RuntimeConfig): McpServer {
  const voiceLines = config.voices
    .map(
      (voice) =>
        `- ${voice.id} (${voice.character}): required language ${voice.requiredLanguage} / ${voice.languageLabel}; effective default model ${voice.defaultModel ?? config.defaultModel}. ${voice.personaHint}`,
    )
    .join("\n");

  const server = new McpServer(
    { name: "fish-audio-tts-mcp", version: "1.0.0" },
    {
      instructions: `You can synthesize expressive Fish Audio speech with the speak tool.

Available voices and mandatory language constraints:
${voiceLines}

Current model policy:
- Global default model: ${config.defaultModel}
- Gemini may override the model per request: ${config.allowModelOverride ? "yes" : "no"}
- s2.1-pro-free is generally preferred for anime/character voices; s3-pro-free is the newer free-tier model; s3-pro requires paid Fish Audio credit.

Rules for every speak call:
1. Always write spoken_text in the exact language required by the selected voice. Never pass Chinese or English text to a Japanese voice.
2. For kurumi / 时崎狂三, spoken_text MUST be natural Japanese (ja) and should preserve her ojou-sama persona (for example 「あら」「〜ですわ」「〜の」「キッヒヒヒ」 when appropriate).
3. Put the user-facing explanation or translation in the translation field, normally in the user's own language (for example Chinese).
4. If speak returns an isError language-validation message, rewrite spoken_text in the required language and call speak again; do not repeat the same invalid text.
5. After a successful speak call, always include in your reply: the clickable player link, the exact spoken line, and the translation/explanation so the user can listen and follow along.`,
    },
  );

  server.registerResource(
    "fish-tts-player",
    MCP_APP_PLAYER_URI,
    {
      description: "Inline MCP Apps audio player for Fish Audio TTS results",
      mimeType: MCP_APP_MIME_TYPE,
      _meta: {
        ui: {
          prefersBorder: true,
          csp: {
            resourceDomains: [origin],
          },
        },
      },
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: MCP_APP_MIME_TYPE,
          text: renderMcpAppPlayerHtml(),
        },
      ],
    }),
  );

  server.registerTool(
    "list_voices",
    {
      title: "List curated Fish Audio voices",
      description: "Lists the live voices configured in this MCP server, including aliases, persona notes, model policy, and mandatory output languages.",
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async () => {
      const voices = config.voices.map((voice) => ({
        id: voice.id,
        referenceId: voice.referenceId,
        character: voice.character,
        aliases: voice.aliases,
        requiredLanguage: voice.requiredLanguage,
        languageLabel: voice.languageLabel,
        personaHint: voice.personaHint,
        sampleText: voice.sampleText,
        defaultModel: voice.defaultModel,
        backgroundImageUrl: voice.backgroundImageUrl,
        themeColor: voice.themeColor,
        effectiveDefaultModel: voice.defaultModel ?? config.defaultModel,
      }));

      return {
        structuredContent: {
          voices,
          defaultModel: config.defaultModel,
          allowModelOverride: config.allowModelOverride,
          updatedAt: config.updatedAt,
        },
        content: [
          {
            type: "text" as const,
            text: [
              "# Available Fish Audio voices",
              `Global default model: \`${config.defaultModel}\`; model override allowed: **${config.allowModelOverride ? "yes" : "no"}**`,
              ...voices.map(
                (voice) =>
                  `- **${voice.id}** — ${voice.character}\n  - Required language: **${voice.requiredLanguage}** (${voice.languageLabel})\n  - Effective default model: \`${voice.effectiveDefaultModel}\`\n  - Aliases: ${voice.aliases.join(", ")}\n  - Persona: ${voice.personaHint}\n  - Sample: ${voice.sampleText}`,
              ),
              "",
              "Always write spoken_text in the selected voice's required language and use translation for the user's language.",
            ].join("\n"),
          },
        ],
      };
    },
  );

  server.registerTool(
    "inspect_fish_voice",
    {
      title: "Inspect a Fish Audio voice",
      description: "Fetches public Fish Audio voice metadata from a voice URL or 32-character voice ID so you can determine its language and style before calling speak.",
      inputSchema: {
        voice_url_or_id: z.string().min(1).describe("Fish Audio voice URL such as https://fish.audio/m/<id> or a raw 32-character hexadecimal voice ID"),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
    },
    async ({ voice_url_or_id }) => {
      try {
        const referenceId = extractFishVoiceId(voice_url_or_id);
        const info = await fetchFishVoiceInfo({ apiKey: env.FISH_API_KEY, referenceId });
        return {
          structuredContent: { referenceId, ...info },
          content: [
            {
              type: "text" as const,
              text: [
                `# Fish Audio voice metadata`,
                `- ID: \`${referenceId}\``,
                `- Title: ${info.title ?? "(unknown)"}`,
                `- Languages: ${info.languages?.join(", ") || "(not published)"}`,
                `- Tags: ${info.tags?.join(", ") || "(none)"}`,
                `- Description: ${info.description ?? "(none)"}`,
                info.default_text ? `- Default sample text: ${info.default_text}` : undefined,
              ]
                .filter(Boolean)
                .join("\n"),
            },
          ],
        };
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  const liveVoiceDescription = buildVoiceEnumDescription(config.voices, config.defaultModel);

  server.registerTool(
    "speak",
    {
      title: "Speak with a Fish Audio voice",
      description: `Synthesizes speech with Fish Audio. The spoken_text must already be written in the selected voice's required language.\n\n${liveVoiceDescription}`,
      inputSchema: {
        voice: z.string().min(1).describe(`Curated voice ID or alias. Available live voices:\n${liveVoiceDescription}`),
        spoken_text: z
          .string()
          .min(1)
          .max(2000)
          .describe("Exact text to synthesize, written in the selected voice's required language (NOT the user's language unless they match)"),
        translation: z
          .string()
          .optional()
          .describe("Translation or explanation in the user's language, shown beside the spoken text"),
        model: z
          .enum(["s2.1-pro-free", "s3-pro-free", "s3-pro"])
          .optional()
          .describe(`Optional Fish Audio model override. Current global default: ${config.defaultModel}; voices may have their own default. s2.1-pro-free is generally preferred for anime/character voices; s3-pro-free is the newer free tier model; s3-pro requires paid Fish Audio credit. If server policy disallows overrides, the configured default model is enforced.`),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
      _meta: {
        ui: {
          resourceUri: MCP_APP_PLAYER_URI,
          visibility: ["model", "app"],
        },
      },
    },
    async ({ voice, spoken_text, translation, model }) => {
      const profile = findVoice(config.voices, voice);
      if (!profile) {
        return errorResult(`Unknown voice '${voice}'. Call list_voices to see the available live voices and aliases.`);
      }

      const validation = validateSpokenLanguage(spoken_text, profile.requiredLanguage, profile.character);
      if (!validation.ok) {
        return {
          isError: true,
          content: [{ type: "text" as const, text: validation.reason }],
        };
      }

      const effectiveModel = (config.allowModelOverride && model) ? model : (profile.defaultModel ?? config.defaultModel);

      try {
        const bytes = await synthesizeFishAudio({
          apiKey: env.FISH_API_KEY,
          text: spoken_text,
          referenceId: profile.referenceId,
          model: effectiveModel,
        });

        const id = crypto.randomUUID();
        const meta: StoredAudioMeta = {
          id,
          voice: profile.id,
          character: profile.character,
          language: profile.requiredLanguage,
          spokenText: spoken_text,
          translation,
          model: effectiveModel,
          createdAt: new Date().toISOString(),
          sizeBytes: bytes.byteLength,
          ttlSeconds: config.audioTtlSeconds,
        };
        await saveAudio(env, id, bytes, meta, config.audioTtlSeconds);

        const audioUrl = `${origin}/audio/${id}.mp3`;
        const playerUrl = `${origin}/play/${id}`;
        const audioBase64 = bytes.byteLength <= MAX_INLINE_AUDIO_BYTES ? arrayBufferToBase64(bytes) : undefined;
        const structuredContent = {
          id,
          voice: profile.id,
          character: profile.character,
          language: profile.requiredLanguage,
          languageLabel: profile.languageLabel,
          spokenText: spoken_text,
          translation,
          model: effectiveModel,
          requestedModel: model,
          audioUrl,
          playerUrl,
          sizeBytes: bytes.byteLength,
          createdAt: meta.createdAt,
          ...(audioBase64 ? { audioBase64 } : {}),
        };

        return {
          structuredContent,
          content: [
            {
              type: "text" as const,
              text: [
                `## ${profile.character} spoke successfully`,
                `- Language: **${profile.languageLabel}**`,
                `- Model: \`${effectiveModel}\``,
                `- Spoken text (${profile.requiredLanguage}): ${spoken_text}`,
                translation ? `- Translation: ${translation}` : undefined,
                `- Player: ${playerUrl}`,
                `- MP3: ${audioUrl}`,
                "",
                "Include the player link, spoken line, and translation in your reply to the user.",
              ]
                .filter(Boolean)
                .join("\n"),
            },
          ],
        };
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  return server;
}
