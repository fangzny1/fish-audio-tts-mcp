import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { renderAdminHtml } from "./adminUi";
import { getRuntimeConfig, resetRuntimeConfig, saveRuntimeConfig } from "./config";
import { extractFishVoiceId, fetchFishVoiceInfo, synthesizeFishAudio } from "./fish";
import { validateSpokenLanguage } from "./langCheck";
import { createMcpServer } from "./mcp";
import { getAudioBytes, getAudioMeta, getVoiceBackground, saveAudio, saveVoiceBackground } from "./storage";
import type { Env, FishModel, StoredAudioMeta } from "./types";
import { renderStandalonePlayerHtml } from "./ui";
import { findVoice } from "./voices";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, MCP-Session-Id, MCP-Protocol-Version, Last-Event-ID",
  "Access-Control-Expose-Headers": "MCP-Session-Id",
};

const MODELS: readonly FishModel[] = ["s2.1-pro-free", "s3-pro-free", "s3-pro"];
const IMAGE_CONTENT_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
const MAX_BACKGROUND_BYTES = 4 * 1024 * 1024;
const VOICE_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,39}$/;

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function unauthorized(): Response {
  return json(
    {
      error: "unauthorized",
      message: "Provide Authorization: Bearer <MCP_AUTH_TOKEN> or use /mcp/<MCP_AUTH_TOKEN>.",
    },
    401,
  );
}

function adminUnauthorized(): Response {
  return json({ ok: false, error: "unauthorized" }, 401);
}

function isAuthorizedMcpPath(pathname: string, request: Request, env: Env): boolean {
  if (!env.MCP_AUTH_TOKEN) {
    return pathname === "/mcp";
  }
  if (pathname === `/mcp/${env.MCP_AUTH_TOKEN}`) {
    return true;
  }
  if (pathname !== "/mcp") {
    return false;
  }
  return request.headers.get("Authorization") === `Bearer ${env.MCP_AUTH_TOKEN}`;
}

function isAuthorizedAdmin(request: Request, env: Env): boolean {
  if (!env.MCP_AUTH_TOKEN) {
    return true;
  }
  return request.headers.get("Authorization") === `Bearer ${env.MCP_AUTH_TOKEN}`;
}

function htmlPage(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

async function handleMcpRequest(request: Request, env: Env, origin: string): Promise<Response> {
  const config = await getRuntimeConfig(env);
  const server = createMcpServer(env, origin, config);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    await server.connect(transport);
    return await transport.handleRequest(request);
  } finally {
    await transport.close().catch(() => undefined);
    await server.close().catch(() => undefined);
  }
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new Error("request body must be valid JSON");
  }
}

function renderLandingHtml(origin: string): string {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Fish Audio TTS MCP</title>
  <style>
    :root{font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color-scheme:light;--surface:#FFF8F8;--container:#FCE8EC;--high:#F6DDE2;--primary:#A6264E;--on-primary:#fff;--text:#25171C;--muted:#76515B}
    *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:radial-gradient(circle at 10% 0%,#FFD9E2 0,transparent 34%),var(--surface);color:var(--text)}
    main{width:min(860px,100%);padding:clamp(28px,6vw,56px);border-radius:36px;background:color-mix(in srgb,var(--container) 84%,white);box-shadow:0 1px 2px rgba(70,20,35,.08);border:1px solid rgba(166,38,78,.10)}
    .chip{display:inline-flex;border-radius:999px;padding:7px 13px;background:#FFD9E2;color:#3E0018;font-weight:800;font-size:13px}.title{font-size:clamp(34px,7vw,64px);line-height:.98;letter-spacing:-.035em;margin:18px 0 14px}.subtitle{color:var(--muted);font-size:17px;line-height:1.75;max-width:640px}.actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}.btn{display:inline-flex;align-items:center;min-height:46px;padding:0 21px;border-radius:999px;background:var(--primary);color:var(--on-primary);font-weight:850;text-decoration:none;transition:border-radius .24s cubic-bezier(.34,1.56,.64,1),transform .24s cubic-bezier(.34,1.56,.64,1)}.btn:hover{border-radius:16px;transform:translateY(-1px)}.btn.secondary{background:var(--high);color:var(--primary)}code{background:var(--high);padding:3px 7px;border-radius:8px}
  </style>
</head>
<body><main><span class="chip">Cloudflare Workers · MCP · Fish Audio</span><h1 class="title">Fish Audio TTS<br> expressive voice console</h1><p class="subtitle">为 Gemini Custom Connectors 提供角色化 Fish Audio TTS。默认模型已切换为 <code>s2.1-pro-free</code>，支持动态声线管理、双模型 AB 试听和 MCP Apps 内嵌播放器。</p><div class="actions"><a class="btn" href="/admin">打开设置面板</a><a class="btn secondary" href="/health">健康检查</a><a class="btn secondary" href="${origin}/mcp">MCP Endpoint</a></div></main></body>
</html>`;
}

function isFishModel(value: unknown): value is FishModel {
  return typeof value === "string" && MODELS.includes(value as FishModel);
}

async function handleTestSpeak(request: Request, env: Env, origin: string): Promise<Response> {
  const body = (await readJson(request)) as Record<string, unknown>;
  const voiceInput = typeof body.voice === "string" ? body.voice : "";
  const spokenText = typeof body.spoken_text === "string" ? body.spoken_text : "";
  const translation = typeof body.translation === "string" ? body.translation : undefined;
  const requestedModel = isFishModel(body.model) ? body.model : undefined;

  if (!spokenText.trim()) {
    return json({ ok: false, error: "spoken_text must be a non-empty string" }, 400);
  }

  const config = await getRuntimeConfig(env);
  const profile = findVoice(config.voices, voiceInput);
  if (!profile) {
    return json({ ok: false, error: `unknown voice '${voiceInput}'` }, 400);
  }

  const validation = validateSpokenLanguage(spokenText, profile.requiredLanguage, profile.character);
  if (!validation.ok) {
    return json({ ok: false, error: validation.reason }, 400);
  }

  const effectiveModel = (config.allowModelOverride && requestedModel) ? requestedModel : (profile.defaultModel ?? config.defaultModel);
  const bytes = await synthesizeFishAudio({
    apiKey: env.FISH_API_KEY,
    text: spokenText,
    referenceId: profile.referenceId,
    model: effectiveModel,
  });

  const id = crypto.randomUUID();
  const meta: StoredAudioMeta = {
    id,
    voice: profile.id,
    character: profile.character,
    language: profile.requiredLanguage,
    spokenText,
    translation,
    model: effectiveModel,
    createdAt: new Date().toISOString(),
    sizeBytes: bytes.byteLength,
    ttlSeconds: config.audioTtlSeconds,
  };
  await saveAudio(env, id, bytes, meta, config.audioTtlSeconds);

  return json({
    ok: true,
    id,
    voice: profile.id,
    character: profile.character,
    language: profile.requiredLanguage,
    model: effectiveModel,
    sizeBytes: bytes.byteLength,
    playerUrl: `${origin}/play/${id}`,
    audioUrl: `${origin}/audio/${id}.mp3`,
  });
}

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const origin = url.origin;

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    let response: Response;

    if (pathname === "/health" && request.method === "GET") {
      const config = await getRuntimeConfig(env);
      response = json({
        ok: true,
        service: "fish-audio-tts-mcp",
        defaultModel: config.defaultModel,
        allowModelOverride: config.allowModelOverride,
        audioTtlSeconds: config.audioTtlSeconds,
        voices: config.voices.map((voice) => voice.id),
        kvBound: Boolean(env.AUDIO_CACHE),
      });
    } else if (pathname === "/admin" && request.method === "GET") {
      response = htmlPage(renderAdminHtml(origin, {
        requiresAuth: Boolean(env.MCP_AUTH_TOKEN),
        kvBound: Boolean(env.AUDIO_CACHE),
      }));
    } else if (pathname === "/api/admin/config" && request.method === "GET") {
      if (!isAuthorizedAdmin(request, env)) {
        response = adminUnauthorized();
      } else {
        const config = await getRuntimeConfig(env);
        response = json({
          ok: true,
          config,
          kvBound: Boolean(env.AUDIO_CACHE),
          requiresAuth: Boolean(env.MCP_AUTH_TOKEN),
        });
      }
    } else if (pathname === "/api/admin/config" && request.method === "PUT") {
      if (!isAuthorizedAdmin(request, env)) {
        response = adminUnauthorized();
      } else {
        try {
          const config = await saveRuntimeConfig(env, await readJson(request));
          response = json({ ok: true, config });
        } catch (error) {
          response = json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400);
        }
      }
    } else if (pathname === "/api/admin/config/reset" && request.method === "POST") {
      if (!isAuthorizedAdmin(request, env)) {
        response = adminUnauthorized();
      } else {
        const config = await resetRuntimeConfig(env);
        response = json({ ok: true, config });
      }
    } else if (pathname === "/api/admin/inspect-voice" && request.method === "POST") {
      if (!isAuthorizedAdmin(request, env)) {
        response = adminUnauthorized();
      } else {
        try {
          const body = (await readJson(request)) as { voice_url_or_id?: unknown };
          if (typeof body.voice_url_or_id !== "string" || !body.voice_url_or_id.trim()) {
            throw new Error("voice_url_or_id must be a non-empty string");
          }
          const referenceId = extractFishVoiceId(body.voice_url_or_id);
          const info = await fetchFishVoiceInfo({ apiKey: env.FISH_API_KEY, referenceId });
          response = json({ ok: true, info });
        } catch (error) {
          response = json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400);
        }
      }
    } else if (pathname.startsWith("/api/admin/voices/") && pathname.endsWith("/background") && request.method === "POST") {
      if (!isAuthorizedAdmin(request, env)) {
        response = adminUnauthorized();
      } else {
        try {
          const id = decodeURIComponent(pathname.slice("/api/admin/voices/".length, -"/background".length));
          if (!VOICE_ID_PATTERN.test(id)) {
            throw new Error("voice id must be a lowercase slug");
          }
          const contentType = (request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
          if (!IMAGE_CONTENT_TYPES.has(contentType)) {
            throw new Error("Content-Type must be image/png, image/jpeg, image/webp, or image/gif");
          }
          const bytes = await request.arrayBuffer();
          if (bytes.byteLength === 0) {
            throw new Error("image body is empty");
          }
          if (bytes.byteLength > MAX_BACKGROUND_BYTES) {
            throw new Error("image body must be at most 4 MB");
          }
          await saveVoiceBackground(env, id, bytes, contentType);
          response = json({ ok: true, backgroundImageUrl: `${origin}/bg/${encodeURIComponent(id)}?v=${Date.now()}` });
        } catch (error) {
          response = json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400);
        }
      }
    } else if (pathname === "/api/admin/test-speak" && request.method === "POST") {
      if (!isAuthorizedAdmin(request, env)) {
        response = adminUnauthorized();
      } else {
        try {
          response = await handleTestSpeak(request, env, origin);
        } catch (error) {
          response = json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400);
        }
      }
    } else if ((pathname === "/mcp" || pathname.startsWith("/mcp/")) && ["POST", "GET", "DELETE"].includes(request.method)) {
      if (!isAuthorizedMcpPath(pathname, request, env)) {
        response = unauthorized();
      } else {
        response = await handleMcpRequest(request, env, origin);
      }
    } else if (pathname.startsWith("/play/") && request.method === "GET") {
      const id = decodeURIComponent(pathname.slice("/play/".length));
      const meta = await getAudioMeta(env, id);
      if (!meta) {
        response = htmlPage(
          `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>音频不存在或已过期</title></head><body style="font-family:system-ui;background:#181114;color:#fff;display:grid;place-items:center;min-height:100vh"><main><h1>音频不存在或已过期</h1><p>Fish Audio 缓存有效期约 1 小时，请回到 Gemini 或设置面板重新生成。</p></main></body></html>`,
          404,
        );
      } else {
        const config = await getRuntimeConfig(env);
        const voiceProfile = findVoice(config.voices, meta.voice);
        response = htmlPage(renderStandalonePlayerHtml(meta, `${origin}/audio/${encodeURIComponent(id)}.mp3`, {
          backgroundImageUrl: voiceProfile?.backgroundImageUrl,
          themeColor: voiceProfile?.themeColor,
        }));
      }
    } else if (pathname.startsWith("/bg/") && request.method === "GET") {
      const id = decodeURIComponent(pathname.slice("/bg/".length));
      const background = await getVoiceBackground(env, id);
      if (!background) {
        response = json({ error: "not_found", message: "Background does not exist." }, 404);
      } else {
        response = new Response(background.bytes, {
          headers: {
            "Content-Type": background.contentType,
            "Cache-Control": "public, max-age=86400",
            "Access-Control-Allow-Origin": "*",
          },
        });
      }
    } else if (pathname.startsWith("/audio/") && pathname.endsWith(".mp3") && request.method === "GET") {
      const id = decodeURIComponent(pathname.slice("/audio/".length, -".mp3".length));
      const bytes = await getAudioBytes(env, id);
      if (!bytes) {
        response = json({ error: "not_found", message: "Audio does not exist or has expired." }, 404);
      } else {
        response = new Response(bytes, {
          headers: {
            "Content-Type": "audio/mpeg",
            "Accept-Ranges": "bytes",
            "Cache-Control": "public, max-age=3600",
            "Access-Control-Allow-Origin": "*",
          },
        });
      }
    } else if (pathname === "/" && request.method === "GET") {
      response = htmlPage(renderLandingHtml(origin));
    } else {
      response = json({ error: "not_found" }, 404);
    }

    return withCors(response);
  },
};
