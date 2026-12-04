// 日鉴 Srijian — Obsidian 插件 1.0
// 只走本机：读日鉴写在 ~/Library/Application Support/Srijian/plugin.json 里的口令和程序位置；
// 读数据时运行日鉴自己的只读命令（ScreenMemory --plugin today|search），写的时候打开 srijian:// 链接交给开着的日鉴去做。
// 不联网，不带任何统计。MIT 许可。
import { App, ItemView, MarkdownView, Modal, Notice, Plugin, PluginSettingTab, Setting, WorkspaceLeaf, Editor } from "obsidian";
import type { MarkdownFileInfo } from "obsidian";

const VIEW_TYPE = "srijian-today";
const BUNDLE_ID = "local.screenmemory.recorder";

interface BridgeInfo { pid: number; token: string; executable: string; version: string; scheme: string }
interface Segment { start: string; end: string; category: string; color: string; app: string }
interface Pending { key: string; title: string; body: string }
interface Today { date: string; total: string; segments: Segment[]; pending: Pending[]; saved: number; limited: boolean }
interface SearchHit { day: string; time?: string; source: string; line: string }
interface SrijianSettings { infoPath: string }

const COLORS: Record<string, string> = {
  blue: "#3b82f6", indigo: "#6366f1", green: "#22c55e", purple: "#a855f7",
  teal: "#14b8a6", orange: "#f97316", pink: "#ec4899", gray: "#9ca3af",
};

function nodeRequire(name: string): any {
  // Obsidian 桌面版里有 Node；手机上没有（manifest 里写了 isDesktopOnly）。
  return (window as any).require(name);
}

function defaultInfoPath(): string {
  const os = nodeRequire("os");
  const path = nodeRequire("path");
  return path.join(os.homedir(), "Library", "Application Support", "Srijian", "plugin.json");
}

class Bridge {
  settings: SrijianSettings;
  constructor(settings: SrijianSettings) { this.settings = settings; }

  /** 日鉴开着、设置里允许了插件：返回口令和程序位置；否则 null。 */
  info(): BridgeInfo | null {
    try {
      const fs = nodeRequire("fs");
      const info = JSON.parse(fs.readFileSync(this.settings.infoPath || defaultInfoPath(), "utf8")) as BridgeInfo;
      process.kill(info.pid, 0); // 进程还在不在（不发信号，只是问一下）
      return info;
    } catch (_) {
      return null;
    }
  }

  /** 运行日鉴的只读命令，拿 JSON。 */
  read<T>(args: string[]): Promise<T> {
    const info = this.info();
    if (!info) return Promise.reject(new Error("not running"));
    const childProcess = nodeRequire("child_process");
    return new Promise((resolve, reject) => {
      childProcess.execFile(info.executable, ["--plugin", ...args], { timeout: 15000, maxBuffer: 4 * 1024 * 1024 }, (error: any, stdout: string) => {
        try {
          const parsed = JSON.parse(stdout || "{}");
          if (parsed && parsed.error) { reject(new Error(parsed.error)); return; }
          if (error) { reject(error); return; }
          resolve(parsed as T);
        } catch (e) { reject(error || e); }
      });
    });
  }

  /** 打开 srijian:// 链接（带口令），由开着的日鉴去做。 */
  act(action: string, params: Record<string, string>): boolean {
    const info = this.info();
    if (!info) return false;
    const query = new URLSearchParams({ ...params, token: info.token }).toString();
    nodeRequire("child_process").execFile("open", [`${info.scheme}://${action}?${query}`]);
    return true;
  }

  openApp(): void {
    nodeRequire("child_process").execFile("open", ["-b", BUNDLE_ID]);
  }
}

class TodayView extends ItemView {
  plugin: SrijianPlugin;
  timer: number | null = null;
  constructor(leaf: WorkspaceLeaf, plugin: SrijianPlugin) { super(leaf); this.plugin = plugin; }
  getViewType(): string { return VIEW_TYPE; }
  getDisplayText(): string { return "日鉴 · 今天"; }
  getIcon(): string { return "calendar-clock"; }

  async onOpen(): Promise<void> {
    await this.render();
    this.timer = window.setInterval(() => { this.render(); }, 60 * 1000);
    this.registerInterval(this.timer);
  }

  async render(): Promise<void> {
    const root = this.containerEl.children[1] as HTMLElement;
    root.empty();
    root.addClass("srijian-view");
    const bridge = this.plugin.bridge;
    if (!bridge.info()) {
      root.createEl("p", { text: "日鉴没开着，或者在日鉴「设置 › 打通」里还没打开「让 Obsidian 插件连日鉴」。" , cls: "srijian-muted" });
      const button = root.createEl("button", { text: "打开日鉴" });
      button.onclick = () => { bridge.openApp(); window.setTimeout(() => this.render(), 4000); };
      return;
    }
    let today: Today;
    try {
      today = await bridge.read<Today>(["today"]);
    } catch (e) {
      root.createEl("p", { text: "没读到：" + (e as Error).message, cls: "srijian-muted" });
      return;
    }
    root.createEl("h4", { text: `今天 · 用电脑 ${today.total}` });
    this.timeline(root, today.segments);
    if (today.saved > 0) root.createEl("p", { text: `今天存了 ${today.saved} 条`, cls: "srijian-muted" });
    if (today.pending.length === 0) {
      root.createEl("p", { text: "没有待确认的复盘稿。", cls: "srijian-muted" });
    }
    for (const draft of today.pending) {
      const box = root.createDiv({ cls: "srijian-pending" });
      box.createEl("strong", { text: draft.title });
      const details = box.createEl("details");
      details.createEl("summary", { text: "看一看" });
      details.createEl("pre", { text: draft.body });
      const row = box.createDiv();
      const confirm = row.createEl("button", { text: "确认，写进日记", cls: "mod-cta" });
      confirm.onclick = () => {
        if (bridge.act("confirm", { key: draft.key })) {
          new Notice("已交给日鉴写进日记");
          window.setTimeout(() => this.render(), 2500);
        }
      };
      const open = row.createEl("button", { text: "在日鉴里看" });
      open.onclick = () => bridge.act("show", {});
    }
    if (today.limited) root.createEl("p", { text: "免费版能看最近 30 天，数据都在。", cls: "srijian-muted" });
  }

  /** 时间线缩略：第一段到最后一段，按时长画色块。 */
  timeline(root: HTMLElement, segments: Segment[]): void {
    if (segments.length === 0) { root.createEl("p", { text: "今天还没有记录。", cls: "srijian-muted" }); return; }
    const minutes = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
    const first = minutes(segments[0].start), last = Math.max(...segments.map(s => minutes(s.end)));
    const span = Math.max(1, last - first);
    const bar = root.createDiv({ cls: "srijian-timeline" });
    let cursor = first;
    for (const s of segments) {
      const start = minutes(s.start), end = Math.max(start + 1, minutes(s.end));
      if (start > cursor) bar.createDiv().style.width = `${((start - cursor) / span) * 100}%`;
      const block = bar.createDiv();
      block.style.width = `${((end - start) / span) * 100}%`;
      block.style.background = COLORS[s.color] || COLORS.gray;
      block.title = `${s.start}–${s.end} · ${s.app} · ${s.category}`;
      cursor = end;
    }
    const axis = root.createDiv({ cls: "srijian-axis srijian-muted" });
    axis.createSpan({ text: segments[0].start });
    axis.createSpan({ text: segments[segments.length - 1].end });
  }

  async onClose(): Promise<void> { /* 定时刷新由 registerInterval 收拾 */ }
}

class InputModal extends Modal {
  title: string; placeholder: string; done: (value: string) => void;
  constructor(app: App, title: string, placeholder: string, done: (value: string) => void) {
    super(app); this.title = title; this.placeholder = placeholder; this.done = done;
  }
  onOpen(): void {
    this.titleEl.setText(this.title);
    const input = this.contentEl.createEl("input", { type: "text", placeholder: this.placeholder });
    input.addClass("srijian-full-width");
    input.addEventListener("keydown", (event: KeyboardEvent) => {
      if (event.key === "Enter" && input.value.trim()) { this.close(); this.done(input.value.trim()); }
    });
    window.setTimeout(() => input.focus(), 0);
  }
  onClose(): void { this.contentEl.empty(); }
}

class ResultsModal extends Modal {
  hits: SearchHit[]; query: string; bridge: Bridge;
  constructor(app: App, query: string, hits: SearchHit[], bridge: Bridge) { super(app); this.query = query; this.hits = hits; this.bridge = bridge; }
  onOpen(): void {
    this.titleEl.setText(`搜日鉴：${this.query}（${this.hits.length}）`);
    if (this.hits.length === 0) { this.contentEl.createEl("p", { text: "没找到。", cls: "srijian-muted" }); return; }
    for (const hit of this.hits) {
      const row = this.contentEl.createDiv({ cls: "srijian-hit" });
      const head = row.createDiv({ cls: "srijian-muted" });
      head.createSpan({ text: hit.source, cls: "srijian-tag" });
      head.createSpan({ text: hit.day + (hit.time ? " " + hit.time : "") });
      row.createDiv({ text: hit.line });
      // 点出处：在日鉴里打开那一天（有钟点的打开那一段原始记录）。
      row.onclick = () => { this.bridge.act("open", hit.time ? { day: hit.day, time: hit.time } : { day: hit.day }); this.close(); };
    }
  }
  onClose(): void { this.contentEl.empty(); }
}

class SrijianSettingTab extends PluginSettingTab {
  plugin: SrijianPlugin;
  constructor(app: App, plugin: SrijianPlugin) { super(app, plugin); this.plugin = plugin; }
  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("p", { text: "需要这台 Mac 上装着日鉴，并在日鉴「设置 › 打通」里打开「让 Obsidian 插件连日鉴」。只在本机，不联网，不统计。" });
    new Setting(containerEl)
      .setName("连接文件")
      .setDesc("日鉴写口令的地方。一般不用改；空着就是默认位置。")
      .addText(text => text.setPlaceholder(defaultInfoPath()).setValue(this.plugin.settings.infoPath).onChange(async value => {
        this.plugin.settings.infoPath = value.trim();
        await this.plugin.saveData(this.plugin.settings);
      }));
  }
}

export default class SrijianPlugin extends Plugin {
  settings: SrijianSettings = { infoPath: "" };
  bridge: Bridge = new Bridge(this.settings);

  async onload(): Promise<void> {
    this.settings = Object.assign({ infoPath: "" }, await this.loadData());
    this.bridge = new Bridge(this.settings);
    this.registerView(VIEW_TYPE, leaf => new TodayView(leaf, this));
    this.addRibbonIcon("calendar-clock", "日鉴 · 今天", () => { this.openView(); });
    this.addSettingTab(new SrijianSettingTab(this.app, this));

    this.addCommand({ id: "open-today", name: "打开「日鉴 · 今天」侧栏", callback: () => { this.openView(); } });
    // 日鉴没开着时，下面几条命令是灰的。
    this.addCommand({
      id: "ask", name: "问日鉴",
      checkCallback: (checking: boolean) => {
        if (!this.bridge.info()) return false;
        if (!checking) new InputModal(this.app, "问日鉴", "比如：上周和李娜定的预算是多少？", q => { this.bridge.act("ask", { q }); }).open();
        return true;
      },
    });
    this.addCommand({
      id: "search", name: "搜日鉴",
      checkCallback: (checking: boolean) => {
        if (!this.bridge.info()) return false;
        if (!checking) new InputModal(this.app, "搜日鉴", "搜确认过的复盘稿和你存的", async q => {
          try { new ResultsModal(this.app, q, await this.bridge.read<SearchHit[]>(["search", q]), this.bridge).open(); }
          catch (e) { new Notice("没搜成：" + (e as Error).message); }
        }).open();
        return true;
      },
    });
    this.addCommand({
      id: "save-selection", name: "存一下（选中的一段存进日鉴）",
      editorCheckCallback: (checking: boolean, editor: Editor, view: MarkdownView | MarkdownFileInfo) => {
        const text = editor.getSelection();
        if (!this.bridge.info() || !text.trim()) return false;
        if (!checking) {
          const file = view.file;
          if (this.bridge.act("save", { text: text.slice(0, 4000), title: file ? file.basename : "", file: file ? file.path : "" })) new Notice("存进日鉴了");
        }
        return true;
      },
    });
  }

  async openView(): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE);
    if (existing.length > 0) { await this.app.workspace.revealLeaf(existing[0]); return; }
    const leaf = this.app.workspace.getRightLeaf(false);
    if (!leaf) return;
    await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await this.app.workspace.revealLeaf(leaf);
  }

  onunload(): void { /* 视图由 Obsidian 收拾 */ }
}
