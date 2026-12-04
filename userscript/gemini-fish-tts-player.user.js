// ==UserScript==
// @name         Gemini Fish Audio TTS — Material You Inline Player
// @namespace    https://github.com/fish-audio-tts-mcp
// @version      1.0.1
// @description  在 gemini.google.com 对话中自动将 Fish Audio TTS MCP 音频直链渲染为 Android 16 Material You 内嵌播放卡片，并自动同步 Gemini 亮/暗主题。
// @match        https://gemini.google.com/*
// @grant        GM_xmlhttpRequest
// @connect      *
// @run-at       document-idle
// ==/UserScript==

(function () {
  "use strict";

  const UUID_PATTERN = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
  const AUDIO_URL_RE = new RegExp(`^(https?:\\/\\/[^/\\s]+)\\/audio\\/(${UUID_PATTERN})\\.mp3(?:[?#].*)?$`);
  const PLAY_URL_RE = new RegExp(`^(https?:\\/\\/[^/\\s]+)\\/play\\/(${UUID_PATTERN})(?:[?#].*)?$`);
  const AUTOPLAY_KEY = "fish-tts-autoplay";
  const players = new Set();
  let autoplayEnabled = localStorage.getItem(AUTOPLAY_KEY) === "true";

  function parseLink(link) {
    const href = link.href || link.getAttribute("href") || "";
    const audioMatch = href.match(AUDIO_URL_RE);
    if (audioMatch) {
      return {
        origin: audioMatch[1],
        audioId: audioMatch[2].toLowerCase(),
        audioUrl: `${audioMatch[1]}/audio/${audioMatch[2]}.mp3`,
        playerUrl: `${audioMatch[1]}/play/${audioMatch[2]}`,
      };
    }
    const playMatch = href.match(PLAY_URL_RE);
    if (playMatch) {
      return {
        origin: playMatch[1],
        audioId: playMatch[2].toLowerCase(),
        audioUrl: `${playMatch[1]}/audio/${playMatch[2]}.mp3`,
        playerUrl: `${playMatch[1]}/play/${playMatch[2]}`,
      };
    }
    return null;
  }

  function parseRgbColor(value) {
    const match = String(value || "").match(/rgba?\(([^)]*)\)/i);
    if (!match) return null;
    const body = match[1].trim();
    const parts = body.includes(",")
      ? body.split(/\s*,\s*/)
      : body.split(/\s+/).filter((part) => part !== "/");
    if (parts.length < 3) return null;
    return {
      r: Number(parts[0]),
      g: Number(parts[1]),
      b: Number(parts[2]),
      a: parts[3] === undefined ? 1 : Number(parts[3]),
    };
  }

  function luminanceIsDark(color) {
    if (!color || color.a === 0) return null;
    return (0.299 * color.r + 0.587 * color.g + 0.114 * color.b) < 140;
  }

  function detectGeminiTheme() {
    if (document.body.classList.contains("dark-theme") || document.documentElement.classList.contains("dark-theme")) return "dark";
    if (document.body.classList.contains("light-theme") || document.documentElement.classList.contains("light-theme")) return "light";

    const candidates = [
      document.body,
      document.documentElement,
      document.querySelector("bard-sidenav-container, chat-app, main"),
    ];
    for (const element of candidates) {
      if (!element) continue;
      const result = luminanceIsDark(parseRgbColor(window.getComputedStyle(element).backgroundColor));
      if (result !== null) return result ? "dark" : "light";
    }

    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function syncThemes() {
    const theme = detectGeminiTheme();
    for (const player of players) {
      player.host.dataset.theme = theme;
    }
  }

  function gmGetArrayBuffer(url) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: "GET",
        url,
        responseType: "arraybuffer",
        onload(response) {
          if (response.status >= 200 && response.status < 300 && response.response) {
            resolve(response.response);
          } else if (response.status === 404) {
            reject(Object.assign(new Error("音频已过期（缓存约 1 小时）"), { expired: true, status: response.status }));
          } else {
            reject(Object.assign(new Error(`音频加载失败（HTTP ${response.status || 0}）`), { status: response.status }));
          }
        },
        onerror() {
          reject(new Error("音频网络加载失败，请检查 Worker 或网络连接"));
        },
        ontimeout() {
          reject(new Error("音频加载超时"));
        },
      });
    });
  }

  function formatTime(value) {
    if (!Number.isFinite(value) || value < 0) return "0:00";
    const total = Math.floor(value);
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes}:${String(seconds).padStart(2, "0")}`;
  }

  function createStyles() {
    return `
      :host {
        display: block;
        max-width: 560px;
        margin: 10px 0;
        color-scheme: light;
        --surface: #F8F1F3;
        --surface-high: #EFE4E7;
        --text: #201A1C;
        --muted: #6F5C62;
        --primary: #A6264E;
        --on-primary: #FFFFFF;
        --primary-container: #FFD9E2;
        --on-primary-container: #3E0018;
        --outline: #C7A6AE;
        --error: #BA1A1A;
        --spring: cubic-bezier(0.34, 1.56, 0.64, 1);
        font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif;
      }
      :host([data-theme="dark"]) {
        color-scheme: dark;
        --surface: #231C20;
        --surface-high: #2E252A;
        --text: #F5ECEF;
        --muted: #CDB9C0;
        --primary: #FFB1C4;
        --on-primary: #57112B;
        --primary-container: #70344A;
        --on-primary-container: #FFD9E2;
        --outline: #8E6B74;
        --error: #FFB4AB;
      }
      * { box-sizing: border-box; }
      button, a { font: inherit; }
      .card {
        overflow: hidden;
        border-radius: 26px;
        padding: 13px;
        background: var(--surface);
        border: 1px solid color-mix(in srgb, var(--outline) 34%, transparent);
        color: var(--text);
        box-shadow: 0 1px 2px color-mix(in srgb, var(--text) 8%, transparent);
      }
      .main-row { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 12px; align-items: center; }
      .play-fab {
        width: 52px;
        height: 52px;
        border: 0;
        border-radius: 9999px;
        display: grid;
        place-items: center;
        flex: none;
        color: var(--on-primary);
        background: var(--primary);
        cursor: pointer;
        transition: border-radius .25s var(--spring), transform .25s var(--spring), opacity .2s ease;
      }
      .play-fab.playing { border-radius: 18px; }
      .play-fab:hover { transform: scale(1.045); }
      .play-fab:active { transform: scale(.95); }
      .play-fab:disabled { opacity: .58; cursor: wait; }
      .play-fab svg { width: 25px; height: 25px; fill: currentColor; }
      .timeline { min-width: 0; }
      .status-line { display: flex; align-items: center; gap: 7px; min-height: 20px; margin-bottom: 2px; color: var(--muted); font-size: 12px; font-weight: 720; }
      .spinner {
        width: 14px; height: 14px; border-radius: 50%; flex: none;
        border: 2px solid color-mix(in srgb, var(--primary) 24%, transparent);
        border-top-color: var(--primary);
        animation: spin .8s linear infinite;
      }
      @keyframes spin { to { transform: rotate(360deg); } }
      .seek { width: 100%; height: 42px; display: block; cursor: pointer; touch-action: none; }
      .seek-back { stroke: color-mix(in srgb, var(--text) 17%, transparent); stroke-width: 6; stroke-linecap: round; fill: none; }
      .seek-front { stroke: var(--primary); stroke-width: 6; stroke-linecap: round; fill: none; filter: drop-shadow(0 0 5px color-mix(in srgb, var(--primary) 45%, transparent)); }
      .times { display: flex; justify-content: space-between; margin-top: -4px; color: var(--muted); font-size: 11px; font-weight: 760; font-variant-numeric: tabular-nums; }
      .pill-row { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 9px; align-items: center; }
      .pill {
        min-height: 31px;
        padding: 0 11px;
        border-radius: 999px;
        border: 1px solid color-mix(in srgb, var(--outline) 42%, transparent);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: var(--text);
        background: var(--surface-high);
        font-size: 12px;
        font-weight: 820;
        text-decoration: none;
        cursor: pointer;
        transition: border-radius .22s var(--spring), transform .22s var(--spring), background .2s ease;
      }
      .pill:hover, .pill.active { border-radius: 13px; transform: translateY(-1px); background: var(--primary-container); color: var(--on-primary-container); }
      .pill.active { border-color: color-mix(in srgb, var(--primary) 48%, transparent); }
      .error { color: var(--error); font-weight: 760; }
      .hidden { display: none !important; }
      @media (max-width: 430px) {
        .card { padding: 11px; border-radius: 23px; }
        .main-row { gap: 9px; }
        .play-fab { width: 48px; height: 48px; }
      }
    `;
  }

  function createPlayer(host, info) {
    const shadow = host.shadowRoot || host.attachShadow({ mode: "open" });
    while (shadow.firstChild) shadow.removeChild(shadow.firstChild);

    const styleEl = document.createElement("style");
    styleEl.textContent = createStyles();
    shadow.appendChild(styleEl);

    const svgNS = "http://www.w3.org/2000/svg";
    const makeSvg = (tagName, attributes) => {
      const node = document.createElementNS(svgNS, tagName);
      for (const [name, value] of Object.entries(attributes || {})) node.setAttribute(name, value);
      return node;
    };

    const card = document.createElement("div");
    card.className = "card";

    const mainRow = document.createElement("div");
    mainRow.className = "main-row";

    const playButton = document.createElement("button");
    playButton.className = "play-fab";
    playButton.type = "button";
    playButton.setAttribute("aria-label", "播放或暂停");
    const playSvg = makeSvg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
    const playShape = makeSvg("path", {
      class: "play-shape",
      d: "M8 5.5v13c0 .8.9 1.3 1.6.9l10-6.5c.6-.4.6-1.4 0-1.8l-10-6.5c-.7-.4-1.6.1-1.6.9z",
    });
    playSvg.appendChild(playShape);
    playButton.appendChild(playSvg);

    const timeline = document.createElement("div");
    timeline.className = "timeline";

    const statusLine = document.createElement("div");
    statusLine.className = "status-line";
    const spinner = document.createElement("span");
    spinner.className = "spinner hidden";
    const statusText = document.createElement("span");
    statusText.className = "status-text";
    statusText.textContent = "待用 · 首次播放时加载音频";
    statusLine.append(spinner, statusText);

    const seekSvg = makeSvg("svg", {
      class: "seek",
      viewBox: "0 0 600 42",
      preserveAspectRatio: "none",
      role: "slider",
      "aria-label": "播放进度",
    });
    const waveBack = makeSvg("path", { class: "seek-back" });
    const waveFront = makeSvg("path", { class: "seek-front" });
    seekSvg.append(waveBack, waveFront);

    const times = document.createElement("div");
    times.className = "times";
    const current = document.createElement("span");
    current.className = "current";
    current.textContent = "0:00";
    const duration = document.createElement("span");
    duration.className = "duration";
    duration.textContent = "0:00";
    times.append(current, duration);
    timeline.append(statusLine, seekSvg, times);
    mainRow.append(playButton, timeline);

    const pillRow = document.createElement("div");
    pillRow.className = "pill-row";
    const speed = document.createElement("button");
    speed.className = "pill speed";
    speed.type = "button";
    speed.textContent = "1.0×";
    const loop = document.createElement("button");
    loop.className = "pill loop";
    loop.type = "button";
    loop.textContent = "循环";
    const autoplay = document.createElement("button");
    autoplay.className = "pill autoplay";
    autoplay.type = "button";
    autoplay.textContent = "自动播";
    const download = document.createElement("a");
    download.className = "pill download";
    download.href = "#";
    download.setAttribute("download", "fish-audio-tts.mp3");
    download.textContent = "下载";
    const playerPage = document.createElement("a");
    playerPage.className = "pill player-page";
    playerPage.href = "#";
    playerPage.target = "_blank";
    playerPage.rel = "noopener noreferrer";
    playerPage.textContent = "赏图页 ↗";
    pillRow.append(speed, loop, autoplay, download, playerPage);

    const audio = document.createElement("audio");
    audio.preload = "none";
    card.append(mainRow, pillRow, audio);
    shadow.appendChild(card);

    const el = {
      playButton: shadow.querySelector(".play-fab"),
      playShape: shadow.querySelector(".play-shape"),
      spinner: shadow.querySelector(".spinner"),
      status: shadow.querySelector(".status-text"),
      seek: shadow.querySelector(".seek"),
      waveBack: shadow.querySelector(".seek-back"),
      waveFront: shadow.querySelector(".seek-front"),
      current: shadow.querySelector(".current"),
      duration: shadow.querySelector(".duration"),
      speed: shadow.querySelector(".speed"),
      loop: shadow.querySelector(".loop"),
      autoplay: shadow.querySelector(".autoplay"),
      download: shadow.querySelector(".download"),
      playerPage: shadow.querySelector(".player-page"),
      audio: shadow.querySelector("audio"),
    };

    el.download.href = info.audioUrl;
    el.playerPage.href = info.playerUrl;

    const state = {
      host,
      info,
      arrayBuffer: null,
      loadPromise: null,
      blobUrl: null,
      useBuffer: false,
      audioContext: null,
      audioBuffer: null,
      source: null,
      manualStop: false,
      bufferOffset: 0,
      bufferStartedAt: 0,
      bufferPlaying: false,
      duration: 0,
      rate: 1,
      loop: false,
      playing: false,
      loading: false,
      phase: 0,
      raf: 0,
      scrubbing: false,
    };

    const rates = [1, 1.15, 1.25, 0.85];
    let rateIndex = 0;

    function setStatus(text, loading, isError) {
      el.status.textContent = text;
      el.status.classList.toggle("error", Boolean(isError));
      el.spinner.classList.toggle("hidden", !loading);
    }

    function updatePlayUi() {
      el.playButton.classList.toggle("playing", state.playing);
      if (state.playing) {
        el.playShape.setAttribute("d", "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z");
      } else {
        el.playShape.setAttribute("d", "M8 5.5v13c0 .8.9 1.3 1.6.9l10-6.5c.6-.4.6-1.4 0-1.8l-10-6.5c-.7-.4-1.6.1-1.6.9z");
      }
    }

    function getDuration() {
      if (state.useBuffer) return state.audioBuffer ? state.audioBuffer.duration : 0;
      return el.audio.duration || 0;
    }

    function getCurrentTime() {
      if (!state.useBuffer) return el.audio.currentTime || 0;
      if (!state.audioBuffer) return 0;
      if (!state.bufferPlaying) return state.bufferOffset;
      const elapsed = (state.audioContext.currentTime - state.bufferStartedAt) * state.rate;
      const duration = state.audioBuffer.duration;
      const position = state.bufferOffset + elapsed;
      return state.loop && duration ? position % duration : Math.min(duration, position);
    }

    function progressRatio() {
      const duration = getDuration();
      return duration ? Math.min(1, Math.max(0, getCurrentTime() / duration)) : 0;
    }

    function makeWave(ratio, amplitude, front) {
      const width = 600;
      const base = 23;
      const limit = front ? width * ratio : width;
      let d = "";
      for (let x = 0; x <= limit + 0.1; x += 8) {
        const envelope = Math.sin((x / width) * Math.PI);
        const y = base + Math.sin(x / 23 + state.phase) * amplitude * envelope + Math.sin(x / 47 - state.phase * 0.7) * amplitude * 0.34 * envelope;
        d += `${x === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(2)} `;
      }
      return d || "M0 23";
    }

    function renderFrame() {
      state.phase += state.playing ? 0.105 : 0.025;
      const amplitude = state.playing ? 7.2 : 1.05;
      el.waveBack.setAttribute("d", makeWave(1, amplitude, false));
      el.waveFront.setAttribute("d", makeWave(progressRatio(), amplitude + 1.1, true));
      el.current.textContent = formatTime(getCurrentTime());
      el.duration.textContent = formatTime(getDuration());
      state.raf = requestAnimationFrame(renderFrame);
    }

    function markPlaying(value) {
      state.playing = value;
      updatePlayUi();
    }

    function stopBufferSource() {
      if (!state.source) return;
      state.manualStop = true;
      try { state.source.stop(); } catch (_) {}
      try { state.source.disconnect(); } catch (_) {}
      state.source = null;
    }

    function startBufferAt(offset) {
      if (!state.audioContext || !state.audioBuffer) return;
      stopBufferSource();
      const source = state.audioContext.createBufferSource();
      source.buffer = state.audioBuffer;
      source.playbackRate.value = state.rate;
      source.loop = state.loop;
      source.connect(state.audioContext.destination);
      state.manualStop = false;
      source.onended = () => {
        if (state.manualStop) return;
        state.bufferPlaying = false;
        state.bufferOffset = state.loop ? 0 : state.audioBuffer.duration;
        markPlaying(false);
      };
      const duration = state.audioBuffer.duration;
      source.start(0, duration ? Math.min(Math.max(0, offset), duration - 0.001) : 0);
      state.source = source;
      state.bufferStartedAt = state.audioContext.currentTime;
      state.bufferOffset = Math.max(0, offset);
      state.bufferPlaying = true;
      markPlaying(true);
    }

    async function decodeForBufferPlayback() {
      if (state.audioBuffer) return;
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) throw new Error("此浏览器不支持 AudioContext 备用播放");
      state.audioContext = state.audioContext || new AudioContextCtor();
      state.audioBuffer = await state.audioContext.decodeAudioData(state.arrayBuffer.slice(0));
      state.useBuffer = true;
      state.duration = state.audioBuffer.duration;
    }

    async function playWithBuffer() {
      await decodeForBufferPlayback();
      if (state.audioContext.state === "suspended") {
        try { await state.audioContext.resume(); } catch (_) {}
      }
      const atEnd = state.audioBuffer && state.bufferOffset >= state.audioBuffer.duration - 0.03;
      startBufferAt(atEnd ? 0 : state.bufferOffset);
    }

    function pausePlayback() {
      if (state.useBuffer) {
        state.bufferOffset = getCurrentTime();
        stopBufferSource();
        state.bufferPlaying = false;
      } else {
        el.audio.pause();
      }
      markPlaying(false);
    }

    async function ensureLoaded() {
      if (state.arrayBuffer) return state.arrayBuffer;
      if (state.loadPromise) return state.loadPromise;
      state.loading = true;
      el.playButton.disabled = true;
      setStatus("正在加载音频…", true, false);
      state.loadPromise = gmGetArrayBuffer(info.audioUrl)
        .then((arrayBuffer) => {
          state.arrayBuffer = arrayBuffer;
          state.blobUrl = URL.createObjectURL(new Blob([arrayBuffer], { type: "audio/mpeg" }));
          el.audio.src = state.blobUrl;
          setStatus("已就绪 · Fish Audio", false, false);
          el.playButton.disabled = false;
          return arrayBuffer;
        })
        .catch((error) => {
          state.loadPromise = null;
          el.playButton.disabled = Boolean(error && error.expired);
          setStatus(error && error.expired ? "音频已过期（缓存约 1 小时）" : (error.message || "音频加载失败"), false, true);
          throw error;
        })
        .finally(() => {
          state.loading = false;
        });
      return state.loadPromise;
    }

    async function playPlayback() {
      try {
        await ensureLoaded();
        if (!state.useBuffer) {
          try {
            if (el.audio.ended) el.audio.currentTime = 0;
            await el.audio.play();
            markPlaying(true);
            return;
          } catch (error) {
            const canFallback = error && (error.name === "NotSupportedError" || error.name === "SecurityError" || error.name === "NotAllowedError");
            if (!canFallback) throw error;
            await playWithBuffer();
            return;
          }
        }
        await playWithBuffer();
      } catch (error) {
        if (!state.arrayBuffer) return;
        setStatus(error.message || "播放失败", false, true);
      }
    }

    function seekTo(position) {
      const duration = getDuration();
      if (!duration) return;
      const target = Math.min(duration, Math.max(0, position));
      if (state.useBuffer) {
        state.bufferOffset = target;
        if (state.bufferPlaying) startBufferAt(target);
      } else {
        el.audio.currentTime = target;
      }
    }

    function scrub(event) {
      const rect = el.seek.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      seekTo(ratio * getDuration());
    }

    function updateSpeed() {
      const positionBeforeRateChange = getCurrentTime();
      state.rate = rates[rateIndex];
      el.speed.textContent = `${state.rate.toFixed(2).replace(/0$/, "")}×`;
      if (state.useBuffer) {
        if (state.bufferPlaying) startBufferAt(positionBeforeRateChange);
      } else {
        el.audio.playbackRate = state.rate;
      }
    }

    function setLoop(value) {
      state.loop = value;
      el.loop.classList.toggle("active", value);
      if (state.useBuffer && state.source) state.source.loop = value;
      el.audio.loop = value;
    }

    function syncAutoplayButton() {
      el.autoplay.classList.toggle("active", autoplayEnabled);
    }

    function cleanup() {
      cancelAnimationFrame(state.raf);
      stopBufferSource();
      if (state.blobUrl) URL.revokeObjectURL(state.blobUrl);
      if (state.audioContext) state.audioContext.close().catch(() => {});
      players.delete(playerApi);
    }

    el.playButton.addEventListener("click", () => {
      if (state.playing) pausePlayback();
      else playPlayback();
    });
    el.audio.addEventListener("play", () => markPlaying(true));
    el.audio.addEventListener("pause", () => markPlaying(false));
    el.audio.addEventListener("ended", () => markPlaying(false));
    el.audio.addEventListener("loadedmetadata", () => {
      state.duration = el.audio.duration || 0;
    });
    el.seek.addEventListener("pointerdown", (event) => {
      state.scrubbing = true;
      el.seek.setPointerCapture(event.pointerId);
      scrub(event);
    });
    el.seek.addEventListener("pointermove", (event) => {
      if (state.scrubbing) scrub(event);
    });
    el.seek.addEventListener("pointerup", (event) => {
      state.scrubbing = false;
      try { el.seek.releasePointerCapture(event.pointerId); } catch (_) {}
    });
    el.speed.addEventListener("click", () => {
      rateIndex = (rateIndex + 1) % rates.length;
      updateSpeed();
    });
    el.loop.addEventListener("click", () => setLoop(!state.loop));
    el.autoplay.addEventListener("click", () => {
      autoplayEnabled = !autoplayEnabled;
      localStorage.setItem(AUTOPLAY_KEY, String(autoplayEnabled));
      for (const player of players) player.syncAutoplayButton();
    });

    const playerApi = {
      host,
      info,
      cleanup,
      syncAutoplayButton,
      preloadIfNeeded() {
        if (autoplayEnabled) {
          ensureLoaded().then(() => playPlayback()).catch(() => {});
        }
      },
    };

    syncAutoplayButton();
    updatePlayUi();
    renderFrame();
    players.add(playerApi);
    playerApi.preloadIfNeeded();
    return playerApi;
  }

  function insertionPointFor(link) {
    return link.closest("p, li, blockquote") || link.closest("response-element") || link;
  }

  function scanLinks() {
    const links = document.querySelectorAll("a[href]");
    for (const link of links) {
      try {
        const info = parseLink(link);
        if (!info) continue;

        const messageScope = link.closest("message-content, response-container") || link.parentElement;
        if (!messageScope) continue;
        const existingMounts = Array.from(messageScope.querySelectorAll(`[data-fish-tts-audio-id="${info.audioId}"]`));
        if (existingMounts.length > 1) {
          for (const duplicate of existingMounts.slice(1)) duplicate.remove();
        }
        if (existingMounts.length > 0) continue;

        const host = document.createElement("div");
        host.className = "fish-tts-inline-host";
        host.dataset.fishTtsAudioId = info.audioId;
        host.dataset.theme = detectGeminiTheme();

        const insertionPoint = insertionPointFor(link);
        if (insertionPoint && insertionPoint.parentElement) {
          insertionPoint.insertAdjacentElement("afterend", host);
        } else {
          link.insertAdjacentElement("afterend", host);
        }
        createPlayer(host, info);
      } catch (err) {
        console.error("[fish-tts]", err);
      }
    }

    for (const player of Array.from(players)) {
      if (!player.host.isConnected) player.cleanup();
    }
  }

  let scanTimer = 0;
  function scheduleScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scanLinks, 140);
  }

  const bodyObserver = new MutationObserver(scheduleScan);
  bodyObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-busy", "class", "style"],
  });

  const themeObserver = new MutationObserver(syncThemes);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "style", "data-theme"],
  });
  themeObserver.observe(document.body, {
    attributes: true,
    attributeFilter: ["class", "style", "data-theme"],
  });

  const darkMedia = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  if (darkMedia) {
    if (typeof darkMedia.addEventListener === "function") darkMedia.addEventListener("change", syncThemes);
    else if (typeof darkMedia.addListener === "function") darkMedia.addListener(syncThemes);
  }

  window.addEventListener("storage", (event) => {
    if (event.key !== AUTOPLAY_KEY) return;
    autoplayEnabled = event.newValue === "true";
    for (const player of players) player.syncAutoplayButton();
  });

  scanLinks();
  syncThemes();
})();
