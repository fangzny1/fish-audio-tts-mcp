# Fish Audio TTS MCP Server

一个部署在 **Cloudflare Workers** 上的 TypeScript MCP Server，用来把 Fish Audio 的免费 TTS 模型（`s3-pro-free` / `s2.1-pro-free`）接入 **Google Gemini 网页版 Custom Connectors**。

它内置了「时崎狂三」声线 preset，并通过服务端语言校验防止模型把中文直接传给日语声线；同时提供 **MCP Apps 内嵌播放器** 和普通 HTTPS 播放页两种收听方式。

> 本项目不包含任何真实 API Key。请使用 Fish Audio 控制台生成的密钥，并通过 `.dev.vars`（本地）或 `wrangler secret`（线上）注入。

---

## 1. 项目特性

- **Fish Audio 免费模型优先**
  - 默认使用 `s2.1-pro-free`（更适合动漫/角色声线）
  - 可选 `s3-pro-free`（新版免费模型）
  - 保留 `s3-pro` 选项，但付费/配额不足时 Fish Audio 可能返回 402
- **声线与语言强约束 + 防呆纠错**
  - `kurumi` / 时崎狂三强制要求日语 `spoken_text`
  - 如果 Gemini 误传中文或英文，工具会返回 `isError: true` 和明确改写指令，让 Gemini 自我纠正后重试
  - 校验前会忽略 `[laugh]`、`[sigh]`、`(whisper)` 等 Fish Audio 控制标签
- **Material 3 Expressive `/admin` 设置面板**
  - Android 16 / Material You 风格明暗主题
  - 动态修改全局默认模型、模型 override 策略、音频云端保留时长和声线列表，写入 KV 后热生效
  - 支持 Fish Audio 链接识别、声线编辑、自定义壁纸上传、主题色和在线 AB 试听
- **MCP Apps 内嵌播放器 + HTTPS 播放页双保险**
  - `speak` 工具返回 `ui://fish-tts/player` 所需的 `structuredContent`
  - 同时返回可点击的 `/play/:id` 播放器页面和 `/audio/:id.mp3` 直链
  - 即使客户端不支持 MCP Apps，用户也可以打开普通网页播放
- **Cloudflare Workers 免费部署**
  - 不需要传统服务器
  - 可选绑定 KV，获得跨 isolate 的可配置音频缓存（1 小时 / 24 小时 / 7 天 / 30 天 / 永久保留）
  - 未绑定 KV 时也能运行，使用 isolate 本地内存缓存（最多 20 条）
- **可选 MCP 访问令牌**
  - 设置 `MCP_AUTH_TOKEN` 后，可用 `/mcp/<token>` 或 `Authorization: Bearer <token>` 保护端点

---

## 2. 架构流程

```text
Gemini Web App
  │  Custom Connector / MCP Streamable HTTP
  │  POST /mcp
  ▼
Cloudflare Worker (src/index.ts)
  │  创建无状态 MCP Server + WebStandardStreamableHTTPServerTransport
  ▼
MCP tools (src/mcp.ts)
  ├─ list_voices        列出内置声线、语言约束和人设提示
  ├─ inspect_fish_voice 查询 Fish Audio 声线元数据
  └─ speak              校验语言 → 调用 Fish Audio TTS → 缓存 MP3 → 返回播放器数据
       │
       ├─ 语言不符合声线要求 → isError=true，要求 Gemini 改写后重试
       │
       └─ 合成成功
            ├─ ui://fish-tts/player  → MCP Apps 内嵌播放器
            ├─ /play/:id             → 独立 HTTPS 播放页
            └─ /audio/:id.mp3        → MP3 音频直链（缓存约 1 小时）
```

---

## 3. 前置准备

1. 安装 Node.js（建议 Node.js 20+）和 npm。
2. 注册 Cloudflare 账号，并确保可以使用 Workers。
3. 注册 Fish Audio 账号，在 Fish Audio 控制台创建 API Key。
4. 克隆或下载本项目后进入目录：

```bash
cd fish-audio-tts-mcp
npm install
```

---

## 4. 5 分钟快速部署

### 4.1 登录 Cloudflare

```bash
npx wrangler login
```

浏览器会打开 Cloudflare 授权页面，完成授权即可。

### 4.2（可选）创建 KV 音频缓存

不创建 KV 也可以部署；只是音频缓存只在单个 Worker isolate 的内存中短暂可用。生产环境建议创建 KV：

```bash
npx wrangler kv namespace create AUDIO_CACHE
```

命令会输出类似：

```text
{ binding = "AUDIO_CACHE", id = "xxxxxxxxxxxxxxxx", preview_id = "yyyyyyyyyyyy" }
```

然后打开 `wrangler.jsonc`，把文件底部注释掉的 `kv_namespaces` 示例取消注释，并粘贴真实 namespace ID：

```jsonc
"kv_namespaces": [
  {
    "binding": "AUDIO_CACHE",
    "id": "你的-production-kv-id",
    "preview_id": "你的-preview-kv-id"
  }
]
```

绑定 KV 后，音频和元数据会以 3600 秒 TTL 保存，可跨 isolate 访问。

### 4.3 写入 Fish Audio API Key

不要把 key 写进源码或 `wrangler.jsonc`。使用 Cloudflare secret：

```bash
npx wrangler secret put FISH_API_KEY
```

按提示粘贴你的 Fish Audio API Key。

### 4.4（可选）写入 MCP 访问令牌

公网部署时建议设置一个随机长令牌，避免任何人都能调用你的 TTS 额度：

```bash
npx wrangler secret put MCP_AUTH_TOKEN
```

设置后有两种连接方式：

- URL 路径形式：`https://<your-worker>.workers.dev/mcp/<MCP_AUTH_TOKEN>`
- Header 形式：`Authorization: Bearer <MCP_AUTH_TOKEN>`，URL 使用 `/mcp`

如果客户端不支持自定义 Header，优先使用路径形式。

### 4.5 部署

```bash
npx wrangler deploy
```

部署成功后，Wrangler 会输出你的 Worker 地址，例如：

```text
https://fish-audio-tts-mcp.<your-subdomain>.workers.dev
```

检查健康状态：

```bash
curl https://fish-audio-tts-mcp.<your-subdomain>.workers.dev/health
```

正常返回类似：

```json
{
  "ok": true,
  "service": "fish-audio-tts-mcp",
  "voices": ["kurumi"],
  "kvBound": true
}
```

---

## 5. 本地调试

### 5.1 创建本地环境变量文件

复制示例文件：

```bash
cp .dev.vars.example .dev.vars
```

Windows PowerShell：

```powershell
Copy-Item .dev.vars.example .dev.vars
```

编辑 `.dev.vars`：

```dotenv
FISH_API_KEY=sk-fish-your-api-key-here
# MCP_AUTH_TOKEN=your-random-secret-token
```

注意：`.dev.vars` 已在 `.gitignore` 中，不要提交真实密钥。

### 5.2 启动本地服务

```bash
npx wrangler dev --port 8787
```

访问健康检查：

```bash
curl http://127.0.0.1:8787/health
```

### 5.3 使用 MCP Inspector 调试

可以使用 MCP Inspector 连接本地 Streamable HTTP 端点：

```bash
npx @modelcontextprotocol/inspector
```

在 Inspector UI 中选择 Streamable HTTP / MCP URL，并填写：

```text
http://127.0.0.1:8787/mcp
```

如果本地设置了 `MCP_AUTH_TOKEN`，则填写：

```text
http://127.0.0.1:8787/mcp/<your-random-secret-token>
```

你应该能看到：

- Resources：`ui://fish-tts/player`
- Tools：`list_voices`、`inspect_fish_voice`、`speak`

### 5.4 使用 `/admin` Material 3 Expressive 设置面板

部署或本地启动后打开：

```text
http://127.0.0.1:8787/admin
# 或
https://fish-audio-tts-mcp.<your-subdomain>.workers.dev/admin
```

面板功能：

- 明暗 Material You 主题切换
- 一键复制 Gemini MCP 地址，并快捷打开 Dev Mode / Custom Connectors
- 使用 Connected Segmented Buttons 切换全局默认模型（默认 `s2.1-pro-free`）
- 使用 M3 Switch 控制是否允许 Gemini 在对话中覆盖模型
- 使用触感 M3 preset pills 设置新音频云端保留时长：`1 小时` / `24 小时` / `7 天` / `30 天` / `永久保留`
- 添加、编辑、删除声线；配置会写入 `AUDIO_CACHE` KV 并立即热生效
- 粘贴 Fish Audio 声线链接后自动拉取标题、语言和示例台词
- 为每条声线设置 Material You 主题色和自定义背景图（外链或本地上传到 `/bg/<voiceId>`）
- 在线试听任意模型，或一键生成 `s2.1-pro-free` / `s3-pro-free` AB 对比

如果设置了 `MCP_AUTH_TOKEN`，首次打开 `/admin` 需要输入同一个令牌；令牌只保存在当前浏览器 localStorage。`/api/admin/*` 接口始终要求 Bearer token，未授权会返回 401。

---

## 6. 接入 Gemini 网页端

> Google 的入口名称和可用性可能随账号、地区、语言或实验功能灰度变化。以下以当前 Gemini Web 常见路径为准。

### 6.1 开发者模式调试

1. 打开：

   ```text
   https://gemini.google.com/devmode
   ```

2. 启用开发者/调试模式。
3. 添加或测试 MCP connector。
4. URL 填写你的 Worker MCP 地址，例如：

   ```text
   https://fish-audio-tts-mcp.<your-subdomain>.workers.dev/mcp
   ```

   如果设置了 `MCP_AUTH_TOKEN` 且 Gemini 不支持自定义 Authorization Header，则填写：

   ```text
   https://fish-audio-tts-mcp.<your-subdomain>.workers.dev/mcp/<MCP_AUTH_TOKEN>
   ```

### 6.2 Custom Connectors 正式入口

1. 打开：

   ```text
   https://gemini.google.com/customize/connectors?hl=en
   ```

2. 找到 `+ Custom` 或「自定义连接器」。
3. 填入连接器名称，例如 `Fish Audio TTS`。
4. 填入 MCP URL。
5. 保存后在 Gemini 对话中启用该连接器。

### 6.3 推荐用法

先让 Gemini 查看声线：

```text
使用 Fish Audio TTS 连接器列出可用声线。
```

然后明确要求语言和人设：

```text
用时崎狂三说一段欢迎语。请先用自然日语写 spoken_text，符合她的大小姐敬语人设，translation 用中文解释。
```

成功的工具结果会包含：

- 内嵌 MCP Apps 播放器（如果客户端支持）
- `/play/:id` 独立播放器链接
- `/audio/:id.mp3` MP3 直链
- 日语原文和中文 translation

### 6.4 （可选）Tampermonkey 内嵌播放器脚本

如果 Gemini 网页端不支持 MCP Apps 内嵌 UI，可以安装本仓库自带的 Tampermonkey 用户脚本：

```text
userscript/gemini-fish-tts-player.user.js
```

安装方法：

1. 在浏览器中安装 Tampermonkey 扩展。
2. 打开 Tampermonkey「添加新脚本」。
3. 将 `userscript/gemini-fish-tts-player.user.js` 的完整内容粘贴进去并保存；或在 GitHub 打开该文件后使用 Raw 地址安装。
4. 刷新 `https://gemini.google.com/`。

脚本会自动识别 Gemini 回复中的 Fish Audio `/play/<uuid>` 或 `/audio/<uuid>.mp3` 链接，并在原链接下方渲染 Android 16 Material You 风格内嵌播放卡片。它会跟随 Gemini 亮/暗主题，支持播放/暂停、波形进度拖动、倍速、循环、自动播放、下载 MP3 和打开「赏图页」。音频通过 `GM_xmlhttpRequest` 懒加载，尽量避免 Gemini CSP 对跨域音频的影响；脚本只运行在 Gemini 页面，不需要修改 Worker 或 MCP 配置。

---

## 7. 如何添加更多声线

### 7.1 查找声线语言

在 Fish Audio 声线页面复制 URL，例如：

```text
https://fish.audio/m/68eb6e0954a44834b10d9f48034845e1
```

接入 Gemini 后可让模型调用：

```text
inspect_fish_voice
```

参数：

```json
{
  "voice_url_or_id": "https://fish.audio/m/68eb6e0954a44834b10d9f48034845e1"
}
```

返回结果通常包含标题、语言、标签和默认示例文本。先确认声线适合日语、中文还是英文，再加入 preset。

### 7.2 编辑 `src/voices.ts`

在 `VOICES` 数组中增加一个对象：

```ts
{
  id: "my-voice",
  referenceId: "32位FishAudio声线ID",
  character: "角色或声线名称",
  aliases: ["别名1", "别名2"],
  requiredLanguage: "zh",
  languageLabel: "Chinese (中文)",
  personaHint: "必须使用自然中文，声音和语气应符合……",
  sampleText: "你好，这是一段示例文本。",
}
```

`requiredLanguage` 只能是：

- `"ja"`：文本必须包含平假名或片假名
- `"zh"`：文本必须包含汉字，且不能包含日语假名
- `"en"`：文本必须包含拉丁字母，且不能主要是 CJK 文本

添加后重新运行：

```bash
npx tsc --noEmit
npx wrangler deploy
```

---

## 8. 常见问题

### Q1：为什么 `s3-pro` 返回 402？

`s3-pro` 不是免费模型，可能需要付费额度或更高套餐。免费使用请选择：

- `s2.1-pro-free`（默认，推荐角色声线）
- `s3-pro-free`（新版免费模型）

如果免费模型也返回 402/429，通常表示 Fish Audio 账号配额、速率限制或套餐策略发生变化，请登录 Fish Audio 控制台查看用量。

### Q2：为什么 Gemini 里看不到 `+ Custom`？

可能原因：

1. 账号尚未获得 Custom Connectors 功能灰度。
2. 当前地区、语言或 Google Workspace 策略不支持。
3. Gemini 页面版本较旧，尝试使用：

   ```text
   https://gemini.google.com/customize/connectors?hl=en
   ```

4. 浏览器缓存或账号切换问题，尝试无痕窗口。
5. 部分企业/教育账号由管理员禁用第三方连接器。

这不是 Worker 本身能解决的问题。

### Q3：为什么音频链接默认约 1 小时后过期？

为了保护隐私并控制存储成本，音频缓存 TTL 默认为 3600 秒。可以在 `/admin` 的「音频云端保留时长」中改为 `24 小时`、`7 天`、`30 天` 或 `永久保留`；新设置会应用于之后生成的音频。过期后 `/play/:id` 会显示不存在或已过期，回到 Gemini 重新调用 `speak` 即可。

### Q4：不绑定 KV 能不能用？

能。`wrangler.jsonc` 默认不绑定 KV，便于开箱即用。此时音频保存在当前 Worker isolate 的内存里：

- 最多保留 20 条
- 本地 `wrangler dev` 可用
- 生产环境不同请求可能落到不同 isolate，因此链接不一定稳定

生产环境建议按第 4.2 节创建并绑定 `AUDIO_CACHE`。

### Q5：为什么 Gemini 第一次调用 `speak` 报语言错误后又重试？

这是设计好的防呆机制。比如 `kurumi` 是日语声线，如果 Gemini 把中文直接放进 `spoken_text`，服务端会拒绝合成，并返回明确原因。Gemini 应该把台词改写成自然日语后重新调用，而不是把错误展示给你当最终结果。

### Q6：能不能关闭 API Key 之外的 MCP 访问控制？

可以。不设置 `MCP_AUTH_TOKEN` 时，`/mcp` 可直接访问。但公网部署强烈建议设置令牌，否则任何知道 URL 的人都可能消耗你的 Fish Audio 额度。

### Q7：`inspect_fish_voice` 查不到声线怎么办？

确认输入是以下两种之一：

- 32 位十六进制 ID
- 完整 URL：`https://fish.audio/m/<32位ID>`

另外，私有声线可能需要有效 `FISH_API_KEY`；公开声线也可能因为 Fish Audio API 页面结构或权限策略变化而不返回完整元数据。

---

## 9. 开发命令

```bash
npm install          # 安装依赖
npx tsc --noEmit     # TypeScript 类型检查
npx wrangler dev     # 本地开发
npx wrangler deploy  # 部署到 Cloudflare Workers
```

项目结构：

```text
fish-audio-tts-mcp/
├─ src/
│  ├─ index.ts      # Worker 路由、鉴权、CORS、MCP HTTP 接入
│  ├─ mcp.ts        # MCP Server、resources、tools
│  ├─ voices.ts     # 声线 preset 与语言约束
│  ├─ langCheck.ts  # spoken_text 语言防呆校验
│  ├─ fish.ts       # Fish Audio API 客户端
│  ├─ storage.ts    # KV / 内存混合音频缓存
│  ├─ ui.ts         # MCP Apps 播放器与独立播放页 HTML
│  └─ types.ts      # 共享类型
├─ wrangler.jsonc
├─ tsconfig.json
├─ .dev.vars.example
└─ package.json
```

---

## 10. 安全注意事项

- 永远不要提交 `.dev.vars`。
- 永远不要把真实 `FISH_API_KEY` 写进源码、README、Issue 或 PR。
- 公网部署时建议设置 `MCP_AUTH_TOKEN`。
- 音频直链虽然按随机 UUID 生成，但在未设置 `MCP_AUTH_TOKEN` 时 Worker 本身仍可被公开调用。
- 本项目只做服务端语言约束和输入长度限制，不代表 Fish Audio 的内容政策要求；请遵守 Fish Audio、Google Gemini 和 Cloudflare 的服务条款。

## License

MIT
