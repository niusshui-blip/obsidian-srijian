const Module = require("module");
const fs = require("fs"), os = require("os"), path = require("path");
const calls = [];
const fakeChild = { execFile: (file, args, opts, cb) => { calls.push([file, args]); if (typeof opts === "function") cb = opts; if (cb) cb(null, JSON.stringify(args[1] === "today" ? { date: "2026-11-20", total: "1 小时", segments: [], pending: [{ key: "2026-11-19", title: "t", body: "b" }], saved: 2, limited: false } : [{ day: "2026-11-19", source: "你存的", line: "报价" }])); } };
global.window = { require: n => n === "child_process" ? fakeChild : require(n), setTimeout, setInterval };
class Base { constructor(app) { this.app = app; } }
const origLoad = Module._load;
Module._load = function (req, parent, isMain) {
  if (req === "obsidian") return { ItemView: Base, MarkdownView: Base, Modal: Base, Notice: class {}, Plugin: Base, PluginSettingTab: Base, Setting: Base };
  return origLoad.apply(this, arguments);
};
const Plugin = require(process.argv[2]);
const info = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "sj")), "plugin.json");
const p = new Plugin({});
p.settings.infoPath = info;
const Bridge = p.bridge.constructor;
const b = new Bridge({ infoPath: info });
const out = [];
out.push(["no file → not running", b.info() === null]);
fs.writeFileSync(info, JSON.stringify({ pid: process.pid, token: "T0K", executable: "/fake/ScreenMemory", version: "x", scheme: "srijian" }));
out.push(["file + live pid → running", b.info() && b.info().token === "T0K"]);
fs.writeFileSync(info, JSON.stringify({ pid: 999999, token: "T0K", executable: "/fake/ScreenMemory", version: "x", scheme: "srijian" }));
out.push(["dead pid → not running", b.info() === null]);
fs.writeFileSync(info, JSON.stringify({ pid: process.pid, token: "T0K", executable: "/fake/ScreenMemory", version: "x", scheme: "srijian" }));
b.read(["today"]).then(t => {
  out.push(["read today via --plugin", t.pending.length === 1 && calls[0][0] === "/fake/ScreenMemory" && calls[0][1].join(" ") === "--plugin today"]);
  b.act("confirm", { key: "2026-11-19" });
  const last = calls[calls.length - 1];
  out.push(["confirm link carries token", last[0] === "open" && last[1][0] === "srijian://confirm?key=2026-11-19&token=T0K"]);
  b.act("save", { text: "选中 & 一段", title: "笔记", file: "a/b.md" });
  out.push(["save link encodes text", calls[calls.length - 1][1][0].startsWith("srijian://save?text=%E9%80%89")]);
  for (const [name, ok] of out) console.log((ok ? "PASS " : "FAIL ") + name);
  process.exit(out.every(x => x[1]) ? 0 : 1);
});
