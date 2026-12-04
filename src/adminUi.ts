export interface AdminFlags {
  requiresAuth: boolean;
  kvBound: boolean;
}

export function renderAdminHtml(origin: string, flags: AdminFlags): string {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Fish Audio TTS · 设置面板</title>
  <style>
    :root {
      color-scheme: light;
      --md-sys-color-surface: #FFF8F8;
      --md-sys-color-surface-container-low: #FFF0F2;
      --md-sys-color-surface-container: #FCE8EC;
      --md-sys-color-surface-container-high: #F6DDE2;
      --md-sys-color-primary: #A6264E;
      --md-sys-color-on-primary: #FFFFFF;
      --md-sys-color-primary-container: #FFD9E2;
      --md-sys-color-on-primary-container: #3E0018;
      --md-sys-color-secondary-container: #F5DCE2;
      --md-sys-color-on-secondary-container: #241219;
      --md-sys-color-tertiary-container: #FFE0C2;
      --md-sys-color-on-tertiary-container: #2E1500;
      --md-sys-color-on-surface: #25171C;
      --md-sys-color-on-surface-variant: #74505A;
      --md-sys-color-outline: #C8A7AE;
      --md-sys-color-error: #BA1A1A;
      --md-sys-color-error-container: #FFDAD6;
      --spring: cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    [data-theme="dark"] {
      color-scheme: dark;
      --md-sys-color-surface: #181114;
      --md-sys-color-surface-container-low: #20181B;
      --md-sys-color-surface-container: #251C20;
      --md-sys-color-surface-container-high: #30262A;
      --md-sys-color-primary: #FFB1C4;
      --md-sys-color-on-primary: #5E102B;
      --md-sys-color-primary-container: #860B37;
      --md-sys-color-on-primary-container: #FFD9E2;
      --md-sys-color-secondary-container: #5B3F47;
      --md-sys-color-on-secondary-container: #F7DDE3;
      --md-sys-color-tertiary-container: #633D18;
      --md-sys-color-on-tertiary-container: #FFDEC2;
      --md-sys-color-on-surface: #F0DEE2;
      --md-sys-color-on-surface-variant: #D2BEC3;
      --md-sys-color-outline: #8F6B73;
      --md-sys-color-error: #FFB4AB;
      --md-sys-color-error-container: #93000A;
    }
    * { box-sizing: border-box; }
    html { min-height: 100%; background: var(--md-sys-color-surface); }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif;
      background:
        radial-gradient(circle at 12% -6%, color-mix(in srgb, var(--md-sys-color-primary-container) 72%, transparent) 0, transparent 34%),
        radial-gradient(circle at 92% 18%, color-mix(in srgb, var(--md-sys-color-tertiary-container) 56%, transparent) 0, transparent 28%),
        var(--md-sys-color-surface);
      color: var(--md-sys-color-on-surface);
      transition: background .28s ease, color .28s ease;
    }
    button, input, textarea, select { font: inherit; }
    button { cursor: pointer; }
    .shell { width: min(1240px, calc(100% - 32px)); margin: 0 auto; padding: 22px 0 110px; }
    .topbar {
      position: sticky; top: 12px; z-index: 20;
      display: flex; align-items: center; justify-content: space-between; gap: 14px;
      padding: 12px 14px 12px 20px; margin-bottom: 24px;
      border: 1px solid color-mix(in srgb, var(--md-sys-color-outline) 34%, transparent);
      border-radius: 999px;
      background: color-mix(in srgb, var(--md-sys-color-surface-container-low) 88%, transparent);
      backdrop-filter: blur(22px) saturate(1.28);
    }
    .brand { display: flex; align-items: center; gap: 12px; font-weight: 900; letter-spacing: -.02em; }
    .brand-mark { width: 38px; height: 38px; border-radius: 15px; display: grid; place-items: center; color: var(--md-sys-color-on-primary); background: linear-gradient(135deg, var(--md-sys-color-primary), color-mix(in srgb, var(--md-sys-color-primary) 70%, #FFB86B)); }
    .top-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .icon-button, .text-button, .filled-button, .tonal-button, .danger-button {
      min-height: 42px; border: 0; border-radius: 9999px; padding: 0 16px; font-weight: 800;
      transition: border-radius .24s var(--spring), transform .24s var(--spring), background .2s ease, opacity .2s ease;
    }
    .icon-button { width: 42px; padding: 0; display: grid; place-items: center; background: var(--md-sys-color-secondary-container); color: var(--md-sys-color-on-secondary-container); }
    .text-button { background: transparent; color: var(--md-sys-color-primary); }
    .filled-button { background: var(--md-sys-color-primary); color: var(--md-sys-color-on-primary); }
    .tonal-button { background: var(--md-sys-color-secondary-container); color: var(--md-sys-color-on-secondary-container); }
    .danger-button { background: var(--md-sys-color-error-container); color: var(--md-sys-color-error); }
    .icon-button:hover, .text-button:hover, .filled-button:hover, .tonal-button:hover, .danger-button:hover { border-radius: 16px; transform: translateY(-1px); }
    .icon-button:active, .text-button:active, .filled-button:active, .tonal-button:active, .danger-button:active { transform: scale(.97); }
    .hero { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 24px; align-items: end; margin: 18px 0 26px; }
    .eyebrow { color: var(--md-sys-color-primary); font-size: 13px; font-weight: 900; letter-spacing: .14em; text-transform: uppercase; }
    h1 { margin: 8px 0 10px; font-size: clamp(28px, 4vw, 40px); line-height: 1.02; letter-spacing: -0.02em; }
    .hero p { margin: 0; max-width: 760px; color: var(--md-sys-color-on-surface-variant); line-height: 1.75; }
    .status-row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
    .chip { display: inline-flex; align-items: center; gap: 6px; min-height: 30px; padding: 5px 11px; border-radius: 999px; background: var(--md-sys-color-secondary-container); color: var(--md-sys-color-on-secondary-container); font-size: 12px; font-weight: 800; }
    .chip.primary { background: var(--md-sys-color-primary-container); color: var(--md-sys-color-on-primary-container); }
    .chip.tertiary { background: var(--md-sys-color-tertiary-container); color: var(--md-sys-color-on-tertiary-container); }
    .grid { display: grid; grid-template-columns: repeat(12, 1fr); gap: 18px; }
    .card {
      grid-column: span 12; border-radius: 28px; padding: 22px;
      background: color-mix(in srgb, var(--md-sys-color-surface-container-low) 94%, transparent);
      border: 1px solid color-mix(in srgb, var(--md-sys-color-outline) 26%, transparent);
      box-shadow: 0 1px 2px color-mix(in srgb, var(--md-sys-color-on-surface) 7%, transparent);
    }
    .card.elevated { background: var(--md-sys-color-surface-container); }
    .card h2 { margin: 0 0 14px; font-size: 22px; letter-spacing: -.015em; }
    .card h3 { margin: 0 0 10px; font-size: 17px; }
    .muted { color: var(--md-sys-color-on-surface-variant); line-height: 1.65; }
    .half { grid-column: span 6; }
    @media (max-width: 860px) { .half { grid-column: span 12; } .hero { grid-template-columns: 1fr; } }
    .field { display: grid; gap: 7px; margin-bottom: 14px; }
    .field label { color: var(--md-sys-color-on-surface-variant); font-size: 13px; font-weight: 800; }
    .input, .textarea, .select {
      width: 100%; border: 1px solid color-mix(in srgb, var(--md-sys-color-outline) 72%, transparent);
      border-radius: 18px; padding: 13px 14px; outline: none; color: var(--md-sys-color-on-surface);
      background: color-mix(in srgb, var(--md-sys-color-surface) 64%, var(--md-sys-color-surface-container-low));
      transition: border-color .2s ease, border-radius .24s var(--spring), background .2s ease;
    }
    .textarea { min-height: 96px; resize: vertical; line-height: 1.55; }
    .input:focus, .textarea:focus, .select:focus { border-color: var(--md-sys-color-primary); border-radius: 14px; }
    .row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .copy-box { display: flex; gap: 8px; align-items: center; }
    .copy-box code { flex: 1; min-width: 220px; overflow-wrap: anywhere; padding: 13px 14px; border-radius: 18px; background: var(--md-sys-color-surface-container-high); color: var(--md-sys-color-on-surface); }
    .segmented { display: flex; padding: 4px; border-radius: 999px; background: var(--md-sys-color-surface-container-high); gap: 4px; overflow-x: auto; }
    .segment { position: relative; border: 0; border-radius: 999px; min-height: 42px; padding: 0 16px; white-space: nowrap; background: transparent; color: var(--md-sys-color-on-surface-variant); font-weight: 850; transition: all .24s var(--spring); }
    .segment.active { background: var(--md-sys-color-primary); color: var(--md-sys-color-on-primary); border-radius: 18px; }
    .segment.active:before { content: "✓"; margin-right: 6px; }
    .switch-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 15px 0 5px; }
    .switch { position: relative; width: 58px; height: 34px; flex: none; }
    .switch input { opacity: 0; width: 0; height: 0; }
    .switch-track { position: absolute; inset: 0; border-radius: 999px; background: var(--md-sys-color-surface-container-high); border: 2px solid var(--md-sys-color-outline); transition: all .24s var(--spring); }
    .switch-thumb { position: absolute; top: 6px; left: 7px; width: 18px; height: 18px; border-radius: 999px; background: var(--md-sys-color-outline); transition: all .28s var(--spring); }
    .switch input:checked + .switch-track { background: var(--md-sys-color-primary); border-color: var(--md-sys-color-primary); }
    .switch input:checked + .switch-track .switch-thumb { left: 29px; width: 24px; height: 24px; top: 3px; background: var(--md-sys-color-on-primary); }
    .voice-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 16px; }
    .voice-card { position: relative; overflow: hidden; border-radius: 28px; padding: 18px; background: var(--md-sys-color-surface-container); border: 1px solid color-mix(in srgb, var(--md-sys-color-outline) 24%, transparent); }
    .voice-card:before { content: ""; display: block; position: absolute; inset: 0 0 auto; height: 72px; background: var(--voice-bg, linear-gradient(135deg, var(--md-sys-color-primary-container), var(--md-sys-color-tertiary-container))); background-size: cover; background-position: center 24%; opacity: .66; }
    .voice-card > * { position: relative; }
    .voice-head { display: flex; gap: 12px; align-items: center; margin-top: 42px; }
    .avatar { width: 54px; height: 54px; border-radius: 22px; display: grid; place-items: center; color: var(--md-sys-color-on-primary); background: var(--voice-color, var(--md-sys-color-primary)); font-weight: 950; font-size: 20px; box-shadow: 0 0 0 5px color-mix(in srgb, var(--md-sys-color-surface-container) 78%, transparent); }
    .voice-title { min-width: 0; }
    .voice-title strong { display: block; font-size: 18px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .voice-title span { color: var(--md-sys-color-on-surface-variant); font-size: 13px; }
    .voice-persona { min-height: 66px; margin: 14px 0; color: var(--md-sys-color-on-surface-variant); line-height: 1.55; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .fab { position: fixed; right: 24px; bottom: 24px; z-index: 30; min-height: 58px; padding: 0 22px; border: 0; border-radius: 999px; background: var(--md-sys-color-primary); color: var(--md-sys-color-on-primary); font-weight: 950; font-size: 16px; box-shadow: 0 8px 24px color-mix(in srgb, var(--md-sys-color-primary) 26%, transparent); transition: all .25s var(--spring); }
    .fab:hover { border-radius: 19px; transform: translateY(-2px); }
    .dialog-backdrop { position: fixed; inset: 0; z-index: 50; display: none; align-items: center; justify-content: center; padding: 18px; background: color-mix(in srgb, #000 42%, transparent); backdrop-filter: blur(8px); }
    .dialog-backdrop.open { display: flex; }
    .dialog { width: min(860px, 100%); max-height: min(92vh, 980px); overflow: auto; border-radius: 32px; padding: 24px; background: var(--md-sys-color-surface-container-low); color: var(--md-sys-color-on-surface); border: 1px solid color-mix(in srgb, var(--md-sys-color-outline) 30%, transparent); }
    .dialog h2 { margin: 0 0 14px; font-size: 26px; letter-spacing: -.02em; }
    .form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 14px; }
    .form-grid .wide { grid-column: 1 / -1; }
    @media (max-width: 720px) { .form-grid { grid-template-columns: 1fr; } }
    .fetch-strip { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 8px; padding: 10px; border-radius: 24px; background: var(--md-sys-color-surface-container); margin-bottom: 16px; }
    .thumb-strip { height: 86px; border-radius: 22px; background-size: cover; background-position: center 25%; border: 1px solid color-mix(in srgb, var(--md-sys-color-outline) 30%, transparent); margin-bottom: 14px; }
    .swatches { display: flex; gap: 8px; flex-wrap: wrap; }
    .swatch { width: 34px; height: 34px; border-radius: 999px; border: 2px solid color-mix(in srgb, var(--md-sys-color-surface) 80%, white); background: var(--swatch); transition: transform .22s var(--spring), border-radius .22s var(--spring); }
    .swatch:hover { transform: scale(1.1); border-radius: 13px; }
    input[type="color"] { width: 54px; height: 42px; padding: 3px; border: 0; border-radius: 15px; background: var(--md-sys-color-surface-container-high); }
    .result-grid { display: grid; gap: 12px; margin-top: 14px; }
    .audio-result { padding: 14px; border-radius: 22px; background: var(--md-sys-color-surface-container); }
    .audio-result audio { width: 100%; margin-top: 10px; }
    .snackbar { position: fixed; left: 50%; bottom: 24px; z-index: 80; transform: translate(-50%, 120px); max-width: min(680px, calc(100vw - 32px)); padding: 14px 18px; border-radius: 18px; background: var(--md-sys-color-on-surface); color: var(--md-sys-color-surface); font-weight: 750; transition: transform .28s var(--spring); box-shadow: 0 8px 24px rgba(0,0,0,.22); }
    .snackbar.show { transform: translate(-50%, 0); }
    .hidden { display: none !important; }
    .lock-wrap { min-height: 72vh; display: grid; place-items: center; }
    .lock-card { width: min(520px, 100%); }
  </style>
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <div class="brand"><div class="brand-mark">♪</div><div>Fish Audio TTS<br><span class="muted" style="font-size:12px;font-weight:700">Material 3 Expressive Console</span></div></div>
      <div class="top-actions">
        <button class="text-button hidden" id="logoutBtn" type="button">退出/切换令牌</button>
        <button class="icon-button" id="themeToggle" type="button" title="切换明暗主题">◐</button>
      </div>
    </header>

    <section id="lockView" class="lock-wrap hidden">
      <div class="card elevated lock-card">
        <div class="eyebrow">Locked</div>
        <h1>输入令牌解锁</h1>
        <p class="muted">此 Worker 已启用 MCP_AUTH_TOKEN。请输入令牌以管理运行时配置；令牌只保存在当前浏览器 localStorage。</p>
        <div class="field"><label for="tokenInput">MCP_AUTH_TOKEN</label><input class="input" id="tokenInput" type="password" autocomplete="off" placeholder="输入管理员令牌"></div>
        <button class="filled-button" id="unlockBtn" type="button">解锁设置面板</button>
      </div>
    </section>

    <main id="appView" class="hidden">
      <section class="hero">
        <div>
          <div class="eyebrow">Android 16 · Material You</div>
          <h1> expressive voice console</h1>
          <p>动态管理 Gemini 可用声线、默认免费模型、语言约束、人设提示和自定义角色壁纸。保存后立即写入 KV 并在下一次 MCP 请求热生效。</p>
          <div class="status-row"><span class="chip primary" id="modelChip">模型</span><span class="chip" id="kvChip">KV</span><span class="chip tertiary" id="voiceCountChip">声线</span></div>
        </div>
      </section>

      <section class="grid">
        <article class="card half">
          <h2>Gemini 接入</h2>
          <p class="muted">复制下面地址到 Gemini Custom Connectors。若未设置令牌，则使用不带 token 的 /mcp 地址。</p>
          <div class="copy-box"><code id="mcpUrl"></code><button class="tonal-button" id="copyMcpBtn" type="button">一键复制</button></div>
          <div class="row" style="margin-top:14px"><button class="text-button" data-open="https://gemini.google.com/devmode" type="button">打开 Dev Mode</button><button class="text-button" data-open="https://gemini.google.com/customize/connectors?hl=en" type="button">打开 Custom Connectors</button></div>
        </article>

        <article class="card half elevated">
          <h2>默认合成模型</h2>
          <div class="segmented" id="modelSegments"></div>
          <div class="switch-row"><div><strong>允许 Gemini 对话时自行切换模型</strong><div class="muted">关闭后始终强制执行声线/全局默认模型</div></div><label class="switch"><input id="allowOverrideInput" type="checkbox"><span class="switch-track"><span class="switch-thumb"></span></span></label></div>
          <div style="margin-top:16px"><h3>音频云端保留时长</h3><div class="segmented" id="ttlSegments"></div><p class="muted" style="font-size:12px;margin:8px 0 0">新合成音频将按此时长保留；永久/长期保留会占用 KV 空间（Cloudflare 免费额度 1 GB，约可存 6,500+ 条短音频）。</p></div>
          <div class="row"><button class="filled-button" id="saveModelBtn" type="button">保存模型设置</button><button class="danger-button" id="resetConfigBtn" type="button">恢复默认</button></div>
        </article>

        <article class="card">
          <div class="row" style="justify-content:space-between"><div><h2>声线管理</h2><p class="muted">卡片背景条会展示自定义壁纸；编辑后立即热生效。</p></div></div>
          <div class="voice-grid" id="voiceGrid"></div>
        </article>

        <article class="card">
          <h2>在线试听 & 双模型 AB 对比台</h2>
          <div class="form-grid">
            <div class="field"><label>选择声线</label><select class="select" id="testVoice"></select></div>
            <div class="field"><label>选择模型</label><select class="select" id="testModel"><option value="s2.1-pro-free">s2.1-pro-free（推荐·角色声线）</option><option value="s3-pro-free">s3-pro-free（新版免费）</option><option value="s3-pro">s3-pro（付费）</option></select></div>
            <div class="field wide"><label>台词</label><textarea class="textarea" id="testText"></textarea></div>
            <div class="field wide"><label>可选中文翻译</label><textarea class="textarea" id="testTranslation" style="min-height:64px"></textarea></div>
          </div>
          <div class="row"><button class="filled-button" id="speakBtn" type="button">合成试听</button><button class="tonal-button" id="abBtn" type="button">AB 对比（s2.1 vs s3 free）</button></div>
          <div class="result-grid" id="testResults"></div>
        </article>
      </section>
    </main>
  </div>

  <button class="fab hidden" id="addVoiceFab" type="button">＋ 添加声线</button>

  <div class="dialog-backdrop" id="voiceDialogBackdrop">
    <div class="dialog" role="dialog" aria-modal="true">
      <div class="row" style="justify-content:space-between"><h2 id="dialogTitle">添加声线</h2><button class="icon-button" id="closeDialogBtn" type="button">×</button></div>
      <div class="fetch-strip"><input class="input" id="fetchInput" placeholder="粘贴 Fish Audio 链接或 32 位 ID"><button class="tonal-button" id="fetchVoiceBtn" type="button">自动拉取信息</button></div>
      <div class="thumb-strip hidden" id="bgPreview"></div>
      <div class="form-grid">
        <div class="field"><label>短 ID（小写 slug）</label><input class="input" id="voiceId" placeholder="kurumi"></div>
        <div class="field"><label>Fish Audio Reference ID</label><input class="input" id="referenceId" placeholder="32 位十六进制 ID"></div>
        <div class="field"><label>角色显示名</label><input class="input" id="character" placeholder="时崎狂三 (Kurumi Tokisaki)"></div>
        <div class="field"><label>别名（逗号分隔）</label><input class="input" id="aliases" placeholder="时崎狂三, 狂三, Kurumi"></div>
        <div class="field"><label>强制语言</label><select class="select" id="requiredLanguage"><option value="ja">日本語 ja</option><option value="zh">中文 zh</option><option value="en">English en</option></select></div>
        <div class="field"><label>专属默认模型</label><select class="select" id="voiceDefaultModel"><option value="">跟随全局</option><option value="s2.1-pro-free">s2.1-pro-free</option><option value="s3-pro-free">s3-pro-free</option><option value="s3-pro">s3-pro</option></select></div>
        <div class="field wide"><label>人设与口癖提示</label><textarea class="textarea" id="personaHint"></textarea></div>
        <div class="field wide"><label>示例台词</label><textarea class="textarea" id="sampleText"></textarea></div>
        <div class="field wide"><label>自定义背景图 URL</label><input class="input" id="backgroundImageUrl" placeholder="https://... 或 /bg/voice-id"></div>
        <div class="field wide"><label>本地上传图片</label><div class="row"><input id="bgFile" type="file" accept="image/png,image/jpeg,image/webp,image/gif"><button class="tonal-button" id="uploadBgBtn" type="button">上传并填入</button></div></div>
        <div class="field wide"><label>Material You 主题色</label><div class="row"><input type="color" id="themeColor" value="#A6264E"><div class="swatches"><button class="swatch" style="--swatch:#A6264E" data-color="#A6264E" type="button" title="狂三绯红"></button><button class="swatch" style="--swatch:#6750A4" data-color="#6750A4" type="button" title="星云紫"></button><button class="swatch" style="--swatch:#006494" data-color="#006494" type="button" title="深海蓝"></button><button class="swatch" style="--swatch:#2E6B3E" data-color="#2E6B3E" type="button" title="森野绿"></button><button class="swatch" style="--swatch:#9A5B13" data-color="#9A5B13" type="button" title="暖琥珀"></button></div></div></div>
      </div>
      <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="text-button" id="cancelDialogBtn" type="button">取消</button><button class="filled-button" id="saveVoiceBtn" type="button">保存声线</button></div>
    </div>
  </div>

  <div class="snackbar" id="snackbar"></div>

  <script>
    (function () {
      "use strict";
      var ORIGIN = ${JSON.stringify(origin)};
      var REQUIRES_AUTH = ${flags.requiresAuth ? "true" : "false"};
      var KV_BOUND = ${flags.kvBound ? "true" : "false"};
      var TOKEN_KEY = "fish_audio_admin_token";
      var THEME_KEY = "fish_audio_admin_theme";
      var state = { config: null, editingIndex: -1 };
      var models = ["s2.1-pro-free", "s3-pro-free", "s3-pro"];
      var ttlOptions = [
        { value: 3600, label: "1 小时" },
        { value: 86400, label: "24 小时" },
        { value: 604800, label: "7 天" },
        { value: 2592000, label: "30 天" },
        { value: 0, label: "永久保留" }
      ];
      var labels = {
        "s2.1-pro-free": "s2.1-pro-free（推荐·角色声线）",
        "s3-pro-free": "s3-pro-free（新版免费）",
        "s3-pro": "s3-pro（付费）",
        ja: "日本語 ja",
        zh: "中文 zh",
        en: "English en"
      };

      function $(id) { return document.getElementById(id); }
      function escapeHtml(value) { return String(value == null ? "" : value).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"); }
      function token() { return localStorage.getItem(TOKEN_KEY) || ""; }
      function authHeaders(extra) { var h = extra || {}; if (token()) h.Authorization = "Bearer " + token(); return h; }
      function toast(message) { var el = $("snackbar"); el.textContent = message; el.classList.add("show"); clearTimeout(el._timer); el._timer = setTimeout(function(){ el.classList.remove("show"); }, 3200); }
      function api(path, options) {
        options = options || {};
        options.headers = authHeaders(options.headers || {});
        return fetch(path, options).then(function(res){ return res.json().then(function(data){ if (!res.ok || data.ok === false) throw new Error(data.error || data.message || ("HTTP " + res.status)); return data; }); });
      }
      function effectiveModel(voice) { return voice.defaultModel || state.config.defaultModel; }
      function updateMcpUrl() { $("mcpUrl").textContent = ORIGIN + "/mcp" + (token() ? "/" + token() : ""); }
      function setTheme(theme) { document.documentElement.dataset.theme = theme; localStorage.setItem(THEME_KEY, theme); }

      function initTheme() {
        var saved = localStorage.getItem(THEME_KEY);
        if (!saved) saved = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
        setTheme(saved);
      }

      function renderModelSegments() {
        $("modelSegments").innerHTML = models.map(function(model){ return '<button type="button" class="segment' + (state.config.defaultModel === model ? ' active' : '') + '" data-model="' + model + '">' + labels[model] + '</button>'; }).join("");
        Array.prototype.forEach.call(document.querySelectorAll("#modelSegments .segment"), function(btn){ btn.onclick = function(){ state.config.defaultModel = btn.dataset.model; renderAll(); }; });
      }

      function renderTtlSegments() {
        if (typeof state.config.audioTtlSeconds !== "number") state.config.audioTtlSeconds = 3600;
        $("ttlSegments").innerHTML = ttlOptions.map(function(option){ return '<button type="button" class="segment' + (state.config.audioTtlSeconds === option.value ? ' active' : '') + '" data-ttl="' + option.value + '">' + option.label + '</button>'; }).join("");
        Array.prototype.forEach.call(document.querySelectorAll("#ttlSegments .segment"), function(btn){ btn.onclick = function(){ state.config.audioTtlSeconds = Number(btn.dataset.ttl); renderAll(); }; });
      }

      function renderVoices() {
        $("voiceGrid").innerHTML = state.config.voices.map(function(voice, index){
          var bg = voice.backgroundImageUrl ? 'url("' + escapeHtml(voice.backgroundImageUrl) + '")' : '';
          var color = voice.themeColor || "#A6264E";
          var chips = '<span class="chip primary">' + escapeHtml(labels[voice.requiredLanguage] || voice.requiredLanguage) + '</span><span class="chip tertiary">' + escapeHtml(voice.defaultModel || "跟随全局") + '</span>';
          return '<article class="voice-card" style="--voice-bg:' + (bg || 'linear-gradient(135deg,var(--md-sys-color-primary-container),var(--md-sys-color-tertiary-container))') + ';--voice-color:' + escapeHtml(color) + '">' +
            '<div class="voice-head"><div class="avatar">' + escapeHtml((voice.character || voice.id).slice(0,1)) + '</div><div class="voice-title"><strong>' + escapeHtml(voice.character) + '</strong><span>@' + escapeHtml(voice.id) + '</span></div></div>' +
            '<div class="status-row">' + chips + '</div>' +
            '<div class="voice-persona">' + escapeHtml(voice.personaHint) + '</div>' +
            '<div class="muted" style="font-size:13px">别名：' + escapeHtml((voice.aliases || []).join("、")) + '</div>' +
            '<div class="row" style="margin-top:14px"><button class="tonal-button" data-action="audition" data-index="' + index + '" type="button">试听</button><button class="text-button" data-action="edit" data-index="' + index + '" type="button">编辑</button><button class="danger-button" data-action="delete" data-index="' + index + '" type="button">删除</button></div></article>';
        }).join("");
        Array.prototype.forEach.call(document.querySelectorAll("[data-action]"), function(btn){
          btn.onclick = function(){
            var index = Number(btn.dataset.index);
            if (btn.dataset.action === "edit") openDialog(index);
            if (btn.dataset.action === "delete") deleteVoice(index);
            if (btn.dataset.action === "audition") auditionVoice(index);
          };
        });
      }

      function renderTestVoices() {
        $("testVoice").innerHTML = state.config.voices.map(function(voice){ return '<option value="' + escapeHtml(voice.id) + '">' + escapeHtml(voice.character) + ' · ' + escapeHtml(voice.requiredLanguage) + '</option>'; }).join("");
        var voice = state.config.voices[0];
        if (voice) {
          $("testText").value = voice.sampleText || "";
          $("testModel").value = effectiveModel(voice);
        }
      }

      function renderAll() {
        if (!state.config) return;
        $("modelChip").textContent = "默认 " + state.config.defaultModel;
        $("kvChip").textContent = KV_BOUND ? "KV 已绑定 · 热生效" : "内存模式 · 临时";
        $("voiceCountChip").textContent = state.config.voices.length + " 条声线";
        $("allowOverrideInput").checked = Boolean(state.config.allowModelOverride);
        renderModelSegments();
        renderTtlSegments();
        renderVoices();
        renderTestVoices();
        updateMcpUrl();
      }

      function loadConfig() {
        return api("/api/admin/config").then(function(data){ state.config = data.config; KV_BOUND = data.kvBound; renderAll(); }).catch(function(err){ toast(err.message); if (REQUIRES_AUTH) showLock(); });
      }

      function saveConfig(message) {
        return api("/api/admin/config", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(state.config) }).then(function(data){ state.config = data.config; renderAll(); toast(message || "保存成功，已热生效"); }).catch(function(err){ toast("保存失败：" + err.message); });
      }

      function showLock() { $("lockView").classList.remove("hidden"); $("appView").classList.add("hidden"); $("addVoiceFab").classList.add("hidden"); }
      function showApp() { $("lockView").classList.add("hidden"); $("appView").classList.remove("hidden"); $("addVoiceFab").classList.remove("hidden"); }

      function openDialog(index) {
        state.editingIndex = index;
        var voice = index >= 0 ? state.config.voices[index] : { id:"", referenceId:"", character:"", aliases:[], requiredLanguage:"ja", languageLabel:"Japanese (日本語)", personaHint:"", sampleText:"", defaultModel:"", backgroundImageUrl:"", themeColor:"#A6264E" };
        $("dialogTitle").textContent = index >= 0 ? "编辑声线" : "添加声线";
        $("voiceId").value = voice.id || ""; $("voiceId").disabled = index >= 0;
        $("referenceId").value = voice.referenceId || ""; $("character").value = voice.character || ""; $("aliases").value = (voice.aliases || []).join(", ");
        $("requiredLanguage").value = voice.requiredLanguage || "ja"; $("voiceDefaultModel").value = voice.defaultModel || "";
        $("personaHint").value = voice.personaHint || ""; $("sampleText").value = voice.sampleText || "";
        $("backgroundImageUrl").value = voice.backgroundImageUrl || ""; $("themeColor").value = voice.themeColor || "#A6264E";
        updateBgPreview(); $("voiceDialogBackdrop").classList.add("open");
      }
      function closeDialog() { $("voiceDialogBackdrop").classList.remove("open"); }
      function updateBgPreview() { var url = $("backgroundImageUrl").value.trim(); if (url) { $("bgPreview").style.backgroundImage = 'url("' + url.replace(/"/g, "%22") + '")'; $("bgPreview").classList.remove("hidden"); } else { $("bgPreview").classList.add("hidden"); } }
      function collectVoice() {
        var language = $("requiredLanguage").value;
        return {
          id: $("voiceId").value.trim(), referenceId: $("referenceId").value.trim(), character: $("character").value.trim(),
          aliases: $("aliases").value.split(",").map(function(x){return x.trim();}).filter(Boolean), requiredLanguage: language,
          languageLabel: language === "ja" ? "Japanese (日本語)" : language === "zh" ? "Chinese (中文)" : "English",
          personaHint: $("personaHint").value.trim(), sampleText: $("sampleText").value.trim(),
          defaultModel: $("voiceDefaultModel").value || undefined, backgroundImageUrl: $("backgroundImageUrl").value.trim() || undefined, themeColor: $("themeColor").value || undefined
        };
      }
      function saveVoice() {
        var voice = collectVoice();
        if (state.editingIndex >= 0) state.config.voices[state.editingIndex] = voice; else state.config.voices.push(voice);
        closeDialog(); saveConfig("声线已保存并热生效");
      }
      function deleteVoice(index) {
        var voice = state.config.voices[index];
        if (!confirm("确定删除声线「" + voice.character + "」吗？")) return;
        state.config.voices.splice(index, 1); saveConfig("声线已删除");
      }
      function auditionVoice(index) {
        var voice = state.config.voices[index]; $("testVoice").value = voice.id; $("testText").value = voice.sampleText || ""; $("testModel").value = effectiveModel(voice); window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }); toast("已填入「" + voice.character + "」示例台词");
      }
      function inferLanguage(info) {
        var langs = (info.languages || []).join(" ").toLowerCase(); var sample = info.default_text || "";
        if (langs.indexOf("ja") >= 0 || /[\u3040-\u30ff]/.test(sample)) return "ja";
        if (langs.indexOf("zh") >= 0 || langs.indexOf("chinese") >= 0 || /[\u4e00-\u9fff]/.test(sample)) return "zh";
        return "en";
      }
      function fetchVoiceInfo() {
        var q = $("fetchInput").value.trim(); if (!q) return toast("请先粘贴 Fish Audio 链接或 ID");
        api("/api/admin/inspect-voice", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ voice_url_or_id:q }) }).then(function(data){
          var info = data.info || {}; $("referenceId").value = info.id || q.replace(/[^a-fA-F0-9]/g, "").slice(-32); $("character").value = info.title || $("character").value;
          var lang = inferLanguage(info); $("requiredLanguage").value = lang; $("sampleText").value = info.default_text || $("sampleText").value;
          $("personaHint").value = info.description || $("personaHint").value; toast("已拉取声线信息，请检查后保存");
        }).catch(function(err){ toast("拉取失败：" + err.message); });
      }
      function uploadBackground() {
        var id = $("voiceId").value.trim(); var file = $("bgFile").files && $("bgFile").files[0];
        if (!id) return toast("请先填写短 ID"); if (!file) return toast("请先选择图片"); if (file.size > 4 * 1024 * 1024) return toast("图片不能超过 4 MB");
        fetch("/api/admin/voices/" + encodeURIComponent(id) + "/background", { method:"POST", headers: authHeaders({ "Content-Type": file.type }), body: file }).then(function(res){ return res.json().then(function(data){ if (!res.ok || !data.ok) throw new Error(data.error || "upload failed"); return data; }); }).then(function(data){ $("backgroundImageUrl").value = data.backgroundImageUrl; updateBgPreview(); toast("壁纸上传成功"); }).catch(function(err){ toast("上传失败：" + err.message); });
      }
      function renderTestResult(data, elapsed) {
        var box = document.createElement("div"); box.className = "audio-result";
        box.innerHTML = '<div class="row"><span class="chip primary">' + escapeHtml(data.model) + '</span><span class="chip">' + escapeHtml(data.character) + '</span><span class="chip tertiary">' + Math.round(data.sizeBytes / 1024) + ' KB · ' + elapsed + ' ms</span></div><audio controls src="' + escapeHtml(data.audioUrl) + '"></audio><div class="row" style="margin-top:8px"><a href="' + escapeHtml(data.playerUrl) + '" target="_blank" rel="noopener noreferrer">打开独立播放页</a></div>';
        $("testResults").prepend(box);
      }
      function testSpeak(model) {
        var started = performance.now();
        return api("/api/admin/test-speak", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ voice:$("testVoice").value, spoken_text:$("testText").value, translation:$("testTranslation").value, model:model }) }).then(function(data){ renderTestResult(data, Math.round(performance.now() - started)); });
      }

      $("themeToggle").onclick = function(){ setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"); };
      $("unlockBtn").onclick = function(){ localStorage.setItem(TOKEN_KEY, $("tokenInput").value.trim()); updateMcpUrl(); showApp(); loadConfig(); };
      $("logoutBtn").onclick = function(){ localStorage.removeItem(TOKEN_KEY); location.reload(); };
      $("copyMcpBtn").onclick = function(){ navigator.clipboard.writeText($("mcpUrl").textContent).then(function(){ toast("MCP 地址已复制"); }, function(){ toast("复制失败，请手动复制"); }); };
      Array.prototype.forEach.call(document.querySelectorAll("[data-open]"), function(btn){ btn.onclick = function(){ window.open(btn.dataset.open, "_blank", "noopener"); }; });
      $("saveModelBtn").onclick = function(){ state.config.allowModelOverride = $("allowOverrideInput").checked; saveConfig("模型设置已保存"); };
      $("resetConfigBtn").onclick = function(){ if (!confirm("确定恢复默认配置吗？自定义声线会被清除。")) return; api("/api/admin/config/reset", { method:"POST" }).then(function(data){ state.config = data.config; renderAll(); toast("已恢复默认配置"); }).catch(function(err){ toast("恢复失败：" + err.message); }); };
      $("addVoiceFab").onclick = function(){ openDialog(-1); };
      $("closeDialogBtn").onclick = closeDialog; $("cancelDialogBtn").onclick = closeDialog; $("saveVoiceBtn").onclick = saveVoice; $("fetchVoiceBtn").onclick = fetchVoiceInfo; $("uploadBgBtn").onclick = uploadBackground; $("backgroundImageUrl").oninput = updateBgPreview;
      Array.prototype.forEach.call(document.querySelectorAll(".swatch"), function(btn){ btn.onclick = function(){ $("themeColor").value = btn.dataset.color; }; });
      $("testVoice").onchange = function(){ var voice = state.config.voices.find(function(v){return v.id === $("testVoice").value;}); if (voice) { $("testText").value = voice.sampleText || ""; $("testModel").value = effectiveModel(voice); } };
      $("speakBtn").onclick = function(){ testSpeak($("testModel").value).catch(function(err){ toast("合成失败：" + err.message); }); };
      $("abBtn").onclick = function(){ Promise.all([testSpeak("s2.1-pro-free"), testSpeak("s3-pro-free")]).catch(function(err){ toast("AB 对比失败：" + err.message); }); };

      initTheme();
      if (REQUIRES_AUTH) { $("logoutBtn").classList.remove("hidden"); if (!token()) showLock(); else { showApp(); loadConfig(); } } else { showApp(); loadConfig(); }
      updateMcpUrl();
    })();
  </script>
</body>
</html>`;
}
