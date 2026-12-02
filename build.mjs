// 不装任何依赖也能出 main.js：用 Node 22 自带的 stripTypeScriptTypes 去掉类型，
// 再把 import / export default 换成 Obsidian 要的 CommonJS 写法。
// 想用官方模板那套（esbuild + tsc 类型检查）：npm install 以后 npm run check。
import { readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";

const source = readFileSync(new URL("./src/main.ts", import.meta.url), "utf8");
let js = stripTypeScriptTypes(source, { mode: "strip" });
js = js.replace(/^import\s*\{([^}]*)\}\s*from\s*"obsidian";?/m, (_, names) => `const {${names.split(",").map(n => n.trim()).filter(n => n && !["App", "WorkspaceLeaf", "Editor"].includes(n)).join(", ")}} = require("obsidian");`);
js = js.replace(/^export default class (\w+)/m, "class $1");
js += "\nmodule.exports = SrijianPlugin;\n";
writeFileSync(new URL("./main.js", import.meta.url), "/* 日鉴 Srijian Obsidian 插件（由 src/main.ts 生成，别直接改） */\n\"use strict\";\n" + js);
console.log("main.js written");
