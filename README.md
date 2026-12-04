# 日鉴 Srijian · Obsidian 插件

把日鉴（Mac 上的屏幕日记程序）接进 Obsidian。**需要这台 Mac 上装着日鉴；基础功能免费。**
只在本机运行：不联网，不带任何统计。MIT 许可（保留署名即可）。

## 能做什么（1.0）

1. **侧栏「日鉴 · 今天」**：今天的时间线缩略（只有几点到几点、类别、应用，没有屏幕文字）、待确认的复盘稿；点「确认，写进日记」，和在日鉴里点「写入日记」是同一个动作。
2. **命令「问日鉴」「搜日鉴」**：问的在日鉴窗口里回答（带出处）；搜的结果列在 Obsidian 里，点出处在日鉴里打开那一天或那一段记录。
3. **命令「存一下」**：把当前笔记里选中的一段存进日鉴（进当天日记的「存下的」，能搜、能问）。

日鉴没开着时，侧栏显示「打开日鉴」，其余命令是灰的。

## 怎么连

1. 在日鉴「设置 › 打通」里打开「让 Obsidian 插件连日鉴」（默认关）。
2. 日鉴每次启动生成一个口令，写在 `~/Library/Application Support/Srijian/plugin.json`（只有你能读）。
3. 插件读数据时运行日鉴自己的只读命令 `ScreenMemory --plugin today | search <词>`；确认、存一下、问，打开 `srijian://…?token=口令` 链接交给开着的日鉴去做。网页之类没有口令，点了链接也没用。
4. 每次读和写都记进日鉴的操作日志。第一次运行时 macOS 可能弹窗问能不能用钥匙串，点允许。

## 构建

- 不装依赖：`node build.mjs`（Node 22 自带的去类型功能，把 `src/main.ts` 变成 `main.js`），`node test/harness.cjs "$PWD/main.js"` 用假的 Obsidian 跑一遍。
- 官方那套：`npm install` 后 `npm run check`（tsc 类型检查）。要从 npm 下载依赖，所以没默认做。

装到库里：把 `manifest.json`、`main.js`、`styles.css` 放进 `<库>/.obsidian/plugins/srijian/`，在 Obsidian「第三方插件」里打开。上架社区插件市场的提交等作者在场再做。


## Disclosures

- **Requires a companion app.** This plugin only works with Srijian (日鉴), a separate macOS app that must be installed on the same Mac: https://srijian.github.io/en.html. The Srijian app itself is closed source; this plugin is open source (MIT).
- **Payment is required for full access.** The Srijian app has a free version (it keeps recording, and you can browse and search the last 30 days). AI-written reviews and older records need a paid plan. The plugin itself is free.
- **No network use.** The plugin makes no network requests and has no telemetry.
- **Accesses files outside the vault.** To talk to the Srijian app on the same Mac, the plugin reads `~/Library/Application Support/Srijian/plugin.json` (a local token the app writes), runs the app's own read-only command (`ScreenMemory --plugin today | search <query>`), and opens `srijian://` links so the running app can confirm a review or save a selection. Nothing else outside your vault is read or written.
- Desktop only (macOS).

---

# Srijian · Obsidian plugin

Brings Srijian (a screen-diary app for Mac) into Obsidian. **Needs Srijian on the same Mac; basic features are free.**
Local only: no network, no analytics. MIT licensed.

- Sidebar "Today": a timeline strip (times, categories and apps only — no screen text) and reviews waiting for you; "Confirm" writes the review into your daily note, the same action as in Srijian.
- Commands "Ask Srijian" / "Search Srijian" (results link back to the record in Srijian) and "Save selection".
- Turn on "Let the Obsidian plugin connect" in Srijian › Settings › Connect. When Srijian isn't running the sidebar offers "Open Srijian".
