import type { Env, StoredAudioMeta } from "./types";

const DEFAULT_AUDIO_TTL_SECONDS = 3600;
const MEMORY_LIMIT = 20;

interface MemoryEntry {
  bytes: ArrayBuffer;
  meta: StoredAudioMeta;
  expiresAt: number;
}

interface MemoryBackground {
  bytes: ArrayBuffer;
  contentType: string;
}

const memoryStore = new Map<string, MemoryEntry>();
const memoryBackgrounds = new Map<string, MemoryBackground>();

function pruneMemoryStore(): void {
  const now = Date.now();
  for (const [key, entry] of memoryStore) {
    if (entry.expiresAt <= now) {
      memoryStore.delete(key);
    }
  }
  while (memoryStore.size > MEMORY_LIMIT) {
    const oldestKey = memoryStore.keys().next().value;
    if (oldestKey === undefined) break;
    memoryStore.delete(oldestKey);
  }
}

export async function saveAudio(
  env: Env,
  id: string,
  bytes: ArrayBuffer,
  meta: StoredAudioMeta,
  ttlSeconds = DEFAULT_AUDIO_TTL_SECONDS,
): Promise<void> {
  if (env.AUDIO_CACHE) {
    if (ttlSeconds === 0) {
      await Promise.all([
        env.AUDIO_CACHE.put(`audio:${id}`, bytes),
        env.AUDIO_CACHE.put(`meta:${id}`, JSON.stringify(meta)),
      ]);
    } else {
      await Promise.all([
        env.AUDIO_CACHE.put(`audio:${id}`, bytes, { expirationTtl: ttlSeconds }),
        env.AUDIO_CACHE.put(`meta:${id}`, JSON.stringify(meta), { expirationTtl: ttlSeconds }),
      ]);
    }
    return;
  }

  memoryStore.set(id, {
    bytes,
    meta,
    expiresAt: ttlSeconds === 0 ? Number.POSITIVE_INFINITY : Date.now() + ttlSeconds * 1000,
  });
  pruneMemoryStore();
}

export async function getAudioBytes(env: Env, id: string): Promise<ArrayBuffer | null> {
  if (env.AUDIO_CACHE) {
    return env.AUDIO_CACHE.get(`audio:${id}`, { type: "arrayBuffer" });
  }

  const entry = memoryStore.get(id);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    memoryStore.delete(id);
    return null;
  }
  return entry.bytes;
}

export async function getAudioMeta(env: Env, id: string): Promise<StoredAudioMeta | null> {
  if (env.AUDIO_CACHE) {
    const raw = await env.AUDIO_CACHE.get(`meta:${id}`, { type: "text" });
    if (!raw) return null;
    try {
      return JSON.parse(raw) as StoredAudioMeta;
    } catch {
      return null;
    }
  }

  const entry = memoryStore.get(id);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    memoryStore.delete(id);
    return null;
  }
  return entry.meta;
}

export async function saveVoiceBackground(
  env: Env,
  id: string,
  bytes: ArrayBuffer,
  contentType: string,
): Promise<void> {
  if (env.AUDIO_CACHE) {
    await Promise.all([
      env.AUDIO_CACHE.put(`bg:${id}`, bytes),
      env.AUDIO_CACHE.put(`bg-type:${id}`, contentType),
    ]);
    return;
  }

  memoryBackgrounds.set(id, { bytes, contentType });
  while (memoryBackgrounds.size > MEMORY_LIMIT) {
    const oldestKey = memoryBackgrounds.keys().next().value;
    if (oldestKey === undefined) break;
    memoryBackgrounds.delete(oldestKey);
  }
}

export async function getVoiceBackground(
  env: Env,
  id: string,
): Promise<{ bytes: ArrayBuffer; contentType: string } | null> {
  if (env.AUDIO_CACHE) {
    const [bytes, contentType] = await Promise.all([
      env.AUDIO_CACHE.get(`bg:${id}`, { type: "arrayBuffer" }),
      env.AUDIO_CACHE.get(`bg-type:${id}`, { type: "text" }),
    ]);
    if (!bytes || !contentType) return null;
    return { bytes, contentType };
  }

  return memoryBackgrounds.get(id) ?? null;
}
