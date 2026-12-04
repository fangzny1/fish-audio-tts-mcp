import type { StoredAudioMeta } from "./types";

export const MCP_APP_PLAYER_URI = "ui://fish-tts/player";
export const MCP_APP_MIME_TYPE = "text/html;profile=mcp-app";

export function renderMcpAppPlayerHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Fish Audio TTS Player</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      padding: 18px;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: radial-gradient(circle at top left, rgba(220, 38, 77, 0.24), transparent 38%), #111014;
      color: #f7edf0;
    }
    .card {
      max-width: 720px;
      margin: 0 auto;
      padding: 22px;
      border: 1px solid rgba(255, 91, 125, 0.36);
      border-radius: 20px;
      background: linear-gradient(145deg, rgba(33, 25, 32, 0.96), rgba(15, 14, 18, 0.98));
      box-shadow: 0 18px 60px rgba(0, 0, 0, 0.42);
    }
    .eyebrow { color: #ff8aa5; font-size: 12px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; }
    h1 { margin: 8px 0 12px; font-size: clamp(24px, 5vw, 36px); line-height: 1.1; }
    .badges { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
    .badge {
      border: 1px solid rgba(255, 138, 165, 0.42);
      border-radius: 999px;
      padding: 5px 10px;
      color: #ffd7df;
      background: rgba(210, 35, 72, 0.16);
      font-size: 12px;
      font-weight: 650;
    }
    .spoken {
      margin: 16px 0;
      padding: 16px;
      border-left: 4px solid #e11d48;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.055);
      white-space: pre-wrap;
      line-height: 1.7;
      font-size: 16px;
    }
    .translation { color: #cfc4ca; margin: 0 0 16px; line-height: 1.65; white-space: pre-wrap; }
    audio { width: 100%; margin: 14px 0 18px; accent-color: #e11d48; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; }
    a.button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 38px;
      padding: 8px 14px;
      border-radius: 11px;
      color: white;
      background: #be123c;
      text-decoration: none;
      font-weight: 700;
    }
    a.button.secondary { background: rgba(255, 255, 255, 0.10); border: 1px solid rgba(255,255,255,0.16); }
    .empty { color: #bcadb5; text-align: center; padding: 30px 0; }
  </style>
</head>
<body>
  <main id="app" class="card">
    <div class="empty">Waiting for a Fish Audio narration result…</div>
  </main>
  <script>
    (function () {
      "use strict";
      var app = document.getElementById("app");

      function escapeHtml(value) {
        return String(value == null ? "" : value)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");
      }

      function send(message) {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage(message, "*");
        }
      }

      function parseToolResult(params) {
        if (!params) return null;
        if (params.structuredContent && typeof params.structuredContent === "object") {
          return params.structuredContent;
        }
        var content = params.content;
        if (Array.isArray(content)) {
          for (var i = 0; i < content.length; i++) {
            var item = content[i];
            if (item && item.type === "text" && typeof item.text === "string") {
              try {
                var parsed = JSON.parse(item.text);
                if (parsed && typeof parsed === "object") return parsed;
              } catch (error) {}
            }
          }
        }
        return null;
      }

      function render(data) {
        if (!data || data.isError) {
          app.innerHTML = '<div class="empty">No playable audio was returned.</div>';
          return;
        }
        var character = escapeHtml(data.character || data.voice || "Fish Audio voice");
        var language = escapeHtml(data.languageLabel || data.language || "");
        var model = escapeHtml(data.model || "");
        var spoken = escapeHtml(data.spokenText || data.spoken_text || "");
        var translation = escapeHtml(data.translation || "");
        var audioUrl = typeof data.audioUrl === "string" ? data.audioUrl : "";
        var playerUrl = typeof data.playerUrl === "string" ? data.playerUrl : audioUrl;
        var source = data.audioBase64 ? "data:audio/mpeg;base64," + data.audioBase64 : audioUrl;
        var html = '';
        html += '<div class="eyebrow">Fish Audio TTS</div>';
        html += '<h1>' + character + '</h1>';
        html += '<div class="badges">';
        if (language) html += '<span class="badge">' + language + '</span>';
        if (model) html += '<span class="badge">' + model + '</span>';
        html += '</div>';
        if (spoken) html += '<div class="spoken">' + spoken + '</div>';
        if (translation) html += '<p class="translation">' + translation + '</p>';
        if (source) html += '<audio controls preload="auto" src="' + escapeHtml(source) + '"></audio>';
        html += '<div class="actions">';
        if (audioUrl) html += '<a class="button" href="' + escapeHtml(audioUrl) + '" download="fish-audio-tts.mp3">Download MP3</a>';
        if (playerUrl) html += '<a class="button secondary" href="' + escapeHtml(playerUrl) + '" target="_blank" rel="noopener noreferrer">Open Full Player</a>';
        html += '</div>';
        app.innerHTML = html;
      }

      window.addEventListener("message", function (event) {
        var message = event.data;
        if (!message || message.jsonrpc !== "2.0") return;

        if (message.id === 1) {
          send({ jsonrpc: "2.0", method: "ui/notifications/initialized", params: {} });
          return;
        }

        if (message.method === "ui/notifications/tool-result") {
          render(parseToolResult(message.params));
        }
      });

      send({
        jsonrpc: "2.0",
        id: 1,
        method: "ui/initialize",
        params: {
          appInfo: { name: "fish-audio-tts-player", version: "1.0.0" },
          appCapabilities: {},
          protocolVersion: "2026-01-26"
        }
      });
    })();
  </script>
</body>
</html>`;
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface PlayerVisualOptions {
  backgroundImageUrl?: string;
  themeColor?: string;
}

function sanitizeVisualUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return /^(https?:\/\/|\/bg\/)/.test(value) ? value : undefined;
}

function sanitizeThemeColor(value: string | undefined): string {
  return value && /^#[0-9a-fA-F]{6}$/.test(value) ? value : "#A6264E";
}

export function formatRetentionLabel(ttlSeconds?: number): string {
  if (ttlSeconds === 0) return "音频永久保存";
  if (ttlSeconds === undefined || ttlSeconds === 3600) return "音频缓存约 1 小时";
  if (ttlSeconds % 86400 === 0) return `音频保留约 ${ttlSeconds / 86400} 天`;
  if (ttlSeconds % 3600 === 0) return `音频保留约 ${ttlSeconds / 3600} 小时`;
  return `音频保留约 ${Math.round(ttlSeconds / 60)} 分钟`;
}

export function renderStandalonePlayerHtml(
  meta: StoredAudioMeta,
  audioUrl: string,
  options: PlayerVisualOptions = {},
): string {
  const character = escapeHtml(meta.character);
  const language = escapeHtml(meta.language);
  const spokenText = escapeHtml(meta.spokenText);
  const translation = escapeHtml(meta.translation ?? "");
  const model = escapeHtml(meta.model);
  const retentionLabel = escapeHtml(formatRetentionLabel(meta.ttlSeconds));
  const safeAudioUrl = escapeHtml(audioUrl);
  const seed = sanitizeThemeColor(options.themeColor);
  const backgroundImageUrl = sanitizeVisualUrl(options.backgroundImageUrl);
  const safeBackgroundImageUrl = backgroundImageUrl ? escapeHtml(backgroundImageUrl) : "";

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${character} · Now Playing</title>
  <style>
    :root {
      color-scheme: dark;
      --seed: ${seed};
      --primary: color-mix(in srgb, var(--seed) 72%, white);
      --on-primary: color-mix(in srgb, var(--seed) 18%, black);
      --primary-container: color-mix(in srgb, var(--seed) 66%, #241118);
      --surface-glass: color-mix(in srgb, #170F13 62%, transparent);
      --surface-high: color-mix(in srgb, var(--seed) 16%, #241A20);
      --text: #FFF7FA;
      --muted: color-mix(in srgb, var(--seed) 20%, #D8C4CC);
      --spring: cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    * { box-sizing: border-box; }
    html, body { height: 100%; }
    body {
      margin: 0;
      overflow: hidden;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif;
      background: #130D11;
      color: var(--text);
    }
    .stage { position: fixed; inset: 0; overflow: hidden; isolation: isolate; }
    .wallpaper { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 20%; transform: scale(1.018); filter: saturate(1.08) contrast(1.03); }
    .mesh { position: absolute; inset: -20%; background:
      radial-gradient(circle at 18% 18%, color-mix(in srgb, var(--seed) 70%, white) 0, transparent 25%),
      radial-gradient(circle at 78% 12%, color-mix(in srgb, var(--seed) 76%, black) 0, transparent 30%),
      radial-gradient(circle at 70% 82%, color-mix(in srgb, var(--seed) 46%, #FFD4A8) 0, transparent 28%),
      linear-gradient(145deg, #170F14, color-mix(in srgb, var(--seed) 30%, #171016));
      animation: meshFloat 18s ease-in-out infinite alternate; }
    @keyframes meshFloat { from { transform: rotate(-2deg) scale(1); } to { transform: rotate(2deg) scale(1.06); } }
    .scrim { position: absolute; inset: 0; background:
      linear-gradient(90deg, rgba(12,7,10,.16) 0%, rgba(12,7,10,.02) 34%, rgba(12,7,10,.24) 72%, rgba(12,7,10,.58) 100%),
      linear-gradient(0deg, rgba(10,6,9,.78) 0%, rgba(10,6,9,.28) 34%, rgba(10,6,9,.02) 68%);
      pointer-events: none; }
    .glow { position: absolute; right: -12%; bottom: -28%; width: 62vw; height: 62vw; border-radius: 50%; background: color-mix(in srgb, var(--seed) 36%, transparent); filter: blur(90px); opacity: .5; pointer-events:none; }
    .art-toggle { position: absolute; z-index: 8; top: max(18px, env(safe-area-inset-top)); right: 18px; border: 1px solid rgba(255,255,255,.22); border-radius: 999px; min-height: 42px; padding: 0 16px; color: white; background: rgba(20,12,16,.38); backdrop-filter: blur(18px); font-weight: 850; transition: border-radius .24s var(--spring), transform .24s var(--spring); }
    .art-toggle:hover { border-radius: 16px; transform: translateY(-1px); }
    .sheet { position: absolute; z-index: 7; left: clamp(12px, 4vw, 64px); right: clamp(12px, 8vw, 120px); bottom: max(16px, env(safe-area-inset-bottom)); max-width: 920px; padding: clamp(18px, 3vw, 28px); border-radius: 34px; background: var(--surface-glass); border: 1px solid rgba(255,255,255,.16); backdrop-filter: blur(28px) saturate(1.35); box-shadow: 0 1px 0 rgba(255,255,255,.08) inset; transition: transform .38s var(--spring), opacity .28s ease; }
    body.art-mode .sheet { transform: translateY(calc(100% + 36px)); opacity: .04; pointer-events: none; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
    .chip { display: inline-flex; align-items: center; min-height: 28px; padding: 4px 10px; border-radius: 999px; color: #FFE3EB; background: color-mix(in srgb, var(--seed) 38%, rgba(255,255,255,.08)); border: 1px solid color-mix(in srgb, var(--seed) 44%, rgba(255,255,255,.16)); font-size: 12px; font-weight: 850; }
    h1 { margin: 0 0 10px; font-size: clamp(26px, 4.8vw, 48px); line-height: .98; letter-spacing: -.035em; }
    .spoken { margin: 0 0 10px; font-size: clamp(18px, 2.5vw, 27px); line-height: 1.45; letter-spacing: -.012em; font-weight: 780; white-space: pre-wrap; }
    details.translation { margin: 0 0 14px; color: var(--muted); line-height: 1.6; }
    details.translation summary { cursor: pointer; font-weight: 750; color: color-mix(in srgb, var(--seed) 70%, white); }
    .now-playing { display: grid; grid-template-columns: auto minmax(0,1fr); gap: 16px; align-items: center; margin-top: 12px; }
    .play-fab { width: 72px; height: 72px; border: 0; border-radius: 9999px; display: grid; place-items: center; color: var(--on-primary); background: var(--primary); box-shadow: 0 10px 30px color-mix(in srgb, var(--seed) 34%, transparent); transition: border-radius .28s var(--spring), transform .28s var(--spring), box-shadow .28s ease; }
    .play-fab.playing { border-radius: 22px; }
    .play-fab:hover { transform: scale(1.045); }
    .play-fab:active { transform: scale(.96); }
    .play-icon { width: 30px; height: 30px; fill: currentColor; }
    .timeline-wrap { min-width: 0; }
    .bars { display: flex; align-items: end; gap: 4px; height: 26px; margin-bottom: 4px; }
    .bar { width: 5px; height: 22%; border-radius: 999px; background: color-mix(in srgb, var(--seed) 72%, white); opacity: .82; transform-origin: bottom; animation: pulse 1.3s ease-in-out infinite alternate; }
    .bar:nth-child(2n) { animation-delay: .18s; }.bar:nth-child(3n) { animation-delay: .31s; }.bar:nth-child(4n) { animation-delay: .45s; }
    @keyframes pulse { from { transform: scaleY(.35); } to { transform: scaleY(1); } }
    .seek { width: 100%; height: 54px; display: block; cursor: pointer; touch-action: none; }
    .seek-back { stroke: rgba(255,255,255,.20); stroke-width: 7; stroke-linecap: round; fill: none; }
    .seek-front { stroke: var(--primary); stroke-width: 7; stroke-linecap: round; fill: none; filter: drop-shadow(0 0 8px color-mix(in srgb, var(--seed) 60%, transparent)); }
    .time-row { display: flex; justify-content: space-between; color: var(--muted); font-size: 12px; font-weight: 750; margin-top: -5px; }
    .controls { display: flex; flex-wrap: wrap; gap: 9px; align-items: center; margin-top: 13px; }
    .control-pill { border: 1px solid rgba(255,255,255,.14); border-radius: 999px; min-height: 38px; padding: 0 14px; color: var(--text); background: color-mix(in srgb, var(--seed) 18%, rgba(255,255,255,.07)); font-weight: 820; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; transition: border-radius .24s var(--spring), transform .24s var(--spring), background .2s ease; }
    .control-pill:hover, .control-pill.active { border-radius: 15px; background: color-mix(in srgb, var(--seed) 38%, rgba(255,255,255,.10)); transform: translateY(-1px); }
    .meta { margin-top: 12px; color: color-mix(in srgb, var(--seed) 18%, #BBA8B0); font-size: 12px; }
    #audio { display: none; }
    @media (max-width: 720px) {
      .sheet { left: 10px; right: 10px; border-radius: 30px; padding: 18px; }
      .now-playing { grid-template-columns: auto minmax(0,1fr); gap: 12px; }
      .play-fab { width: 62px; height: 62px; }
      .spoken { font-size: 18px; }
    }
  </style>
</head>
<body>
  <div class="stage">
    ${safeBackgroundImageUrl ? `<img class="wallpaper" src="${safeBackgroundImageUrl}" alt="" referrerpolicy="no-referrer">` : `<div class="mesh"></div>`}
    <div class="scrim"></div><div class="glow"></div>
    <button class="art-toggle" id="artToggle" type="button">赏图模式</button>
    <section class="sheet" aria-label="Now playing">
      <div class="chips"><span class="chip">${language}</span><span class="chip">${model}</span><span class="chip">Fish Audio</span></div>
      <h1>${character}</h1>
      <p class="spoken">${spokenText}</p>
      ${translation ? `<details class="translation" open><summary>中文翻译 / Translation</summary><div>${translation}</div></details>` : ""}
      <audio id="audio" preload="auto" src="${safeAudioUrl}"></audio>
      <div class="now-playing">
        <button class="play-fab" id="playButton" type="button" aria-label="播放或暂停"><svg class="play-icon" id="playIcon" viewBox="0 0 24 24"><path d="M8 5.5v13c0 .8.9 1.3 1.6.9l10-6.5c.6-.4.6-1.4 0-1.8l-10-6.5c-.7-.4-1.6.1-1.6.9z"/></svg></button>
        <div class="timeline-wrap">
          <div class="bars" aria-hidden="true"><span class="bar"></span><span class="bar"></span><span class="bar"></span><span class="bar"></span><span class="bar"></span><span class="bar"></span><span class="bar"></span><span class="bar"></span><span class="bar"></span><span class="bar"></span><span class="bar"></span><span class="bar"></span></div>
          <svg class="seek" id="seek" viewBox="0 0 600 54" preserveAspectRatio="none" role="slider" aria-label="播放进度"><path class="seek-back" id="waveBack" d=""></path><path class="seek-front" id="waveFront" d=""></path></svg>
          <div class="time-row"><span id="currentTime">0:00</span><span id="duration">0:00</span></div>
        </div>
      </div>
      <div class="controls"><button class="control-pill" id="back5" type="button">−5s</button><button class="control-pill" id="forward5" type="button">+5s</button><button class="control-pill" id="speedButton" type="button">1.0×</button><button class="control-pill" id="loopButton" type="button">循环</button><a class="control-pill" href="${safeAudioUrl}" download="fish-audio-tts.mp3">下载 MP3</a></div>
      <div class="meta">Android 16 Material You Now Playing · ${retentionLabel}</div>
    </section>
  </div>
  <script>
    (function () {
      "use strict";
      var audio = document.getElementById("audio");
      var playButton = document.getElementById("playButton");
      var playIcon = document.getElementById("playIcon");
      var seek = document.getElementById("seek");
      var waveBack = document.getElementById("waveBack");
      var waveFront = document.getElementById("waveFront");
      var currentTimeEl = document.getElementById("currentTime");
      var durationEl = document.getElementById("duration");
      var bars = Array.prototype.slice.call(document.querySelectorAll(".bar"));
      var phase = 0;
      var audioContext = null;
      var analyser = null;
      var frequencyData = null;
      var reactive = false;
      var speeds = [0.85, 1, 1.15, 1.25];
      var speedIndex = 1;

      function formatTime(value) {
        if (!isFinite(value) || value < 0) return "0:00";
        var total = Math.floor(value); var minutes = Math.floor(total / 60); var seconds = total % 60;
        return minutes + ":" + String(seconds).padStart(2, "0");
      }
      function progress() { return audio.duration ? Math.min(1, Math.max(0, audio.currentTime / audio.duration)) : 0; }
      function makeWave(progressRatio, amplitude, phaseValue, front) {
        var width = 600; var base = 29; var d = ""; var limit = front ? width * progressRatio : width;
        for (var x = 0; x <= limit + 0.1; x += 8) {
          var envelope = Math.sin((x / width) * Math.PI);
          var y = base + Math.sin(x / 23 + phaseValue) * amplitude * envelope + Math.sin(x / 47 - phaseValue * .7) * amplitude * .38 * envelope;
          d += (x === 0 ? "M" : "L") + x.toFixed(1) + " " + y.toFixed(2) + " ";
        }
        if (!d) d = "M0 29";
        return d;
      }
      function updatePlayIcon() {
        if (audio.paused) {
          playButton.classList.remove("playing");
          playIcon.innerHTML = '<path d="M8 5.5v13c0 .8.9 1.3 1.6.9l10-6.5c.6-.4.6-1.4 0-1.8l-10-6.5c-.7-.4-1.6.1-1.6.9z"/>';
        } else {
          playButton.classList.add("playing");
          playIcon.innerHTML = '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>';
        }
      }
      function setupAnalyser() {
        if (reactive || audioContext) return;
        try {
          var Ctx = window.AudioContext || window.webkitAudioContext;
          if (!Ctx) return;
          audioContext = new Ctx();
          var source = audioContext.createMediaElementSource(audio);
          analyser = audioContext.createAnalyser(); analyser.fftSize = 64;
          source.connect(analyser); analyser.connect(audioContext.destination);
          frequencyData = new Uint8Array(analyser.frequencyBinCount); reactive = true;
        } catch (error) { reactive = false; }
      }
      function updateBars() {
        if (reactive && analyser && frequencyData) {
          analyser.getByteFrequencyData(frequencyData);
          for (var i = 0; i < bars.length; i++) {
            var value = frequencyData[Math.min(frequencyData.length - 1, i * 2)] / 255;
            bars[i].style.transform = "scaleY(" + Math.max(.18, value).toFixed(2) + ")";
            bars[i].style.animation = "none";
          }
        }
      }
      function frame() {
        phase += audio.paused ? .025 : .11;
        var amplitude = audio.paused ? 1.6 : 8.5;
        waveBack.setAttribute("d", makeWave(1, amplitude, phase, false));
        waveFront.setAttribute("d", makeWave(progress(), amplitude + 1.5, phase, true));
        currentTimeEl.textContent = formatTime(audio.currentTime);
        durationEl.textContent = formatTime(audio.duration);
        if (!audio.paused) updateBars();
        requestAnimationFrame(frame);
      }
      function togglePlay() {
        if (audio.paused) { setupAnalyser(); if (audioContext && audioContext.state === "suspended") audioContext.resume().catch(function(){}); audio.play().catch(function(){}); }
        else audio.pause();
      }
      playButton.addEventListener("click", togglePlay);
      audio.addEventListener("play", updatePlayIcon); audio.addEventListener("pause", updatePlayIcon); audio.addEventListener("loadedmetadata", function(){ durationEl.textContent = formatTime(audio.duration); });
      seek.addEventListener("pointerdown", function(event) {
        if (!audio.duration) return;
        var rect = seek.getBoundingClientRect();
        var ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
        audio.currentTime = ratio * audio.duration;
      });
      document.getElementById("back5").addEventListener("click", function(){ audio.currentTime = Math.max(0, audio.currentTime - 5); });
      document.getElementById("forward5").addEventListener("click", function(){ audio.currentTime = Math.min(audio.duration || Infinity, audio.currentTime + 5); });
      document.getElementById("speedButton").addEventListener("click", function(event){ speedIndex = (speedIndex + 1) % speeds.length; audio.playbackRate = speeds[speedIndex]; event.currentTarget.textContent = speeds[speedIndex].toFixed(2).replace(/0$/, "") + "×"; });
      document.getElementById("loopButton").addEventListener("click", function(event){ audio.loop = !audio.loop; event.currentTarget.classList.toggle("active", audio.loop); });
      document.getElementById("artToggle").addEventListener("click", function(){ document.body.classList.toggle("art-mode"); });
      updatePlayIcon(); frame();
      audio.play().then(function(){ setupAnalyser(); }).catch(function(){});
    })();
  </script>
</body>
</html>`;
}
