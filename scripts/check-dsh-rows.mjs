#!/usr/bin/env node
// DSH 升级自检：把 cordis.patch.yml 里引用的 @deepseek-ai/* 包，拿去和某次 DSH 安装
// 自带的 node_modules 对账。DSH 大版本会删除/改名核心包（0.2 删 dsh-client-runtime，
// 0.3 删 dsh-tool-executor-ptc），而 preset 的行引用一断，整条模式会被
// agent-preset-registry 记成 broken —— 报错在运行期，安装期完全看不出来。
//
// 用法：
//   node scripts/check-dsh-rows.mjs                       # 默认找 DSH_ASAR / 常见安装位置
//   node scripts/check-dsh-rows.mjs --dsh D:\DSH\resources\app.asar
//   node scripts/check-dsh-rows.mjs --dsh D:\DSH\resources
//   node scripts/check-dsh-rows.mjs --patch <另一个 cordis.patch.yml>
//
// 退出码：0 = 全部命中；1 = 有缺失（缺失清单打印到 stderr）。
import fs from "node:fs";
import path from "node:path";

const SELF = path.resolve(import.meta.dirname, "..");

function arg(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : null;
}

/** 把 --dsh 的几种写法收敛成 app.asar 文件路径。 */
function resolveAsar(input) {
  const candidates = [];
  const push = (p) => p && candidates.push(p);
  if (input) push(input.endsWith(".asar") ? input : path.join(input, "app.asar"));
  push(process.env.DSH_ASAR);
  push(path.join(process.env.LOCALAPPDATA ?? "", "Programs", "dsh", "resources", "app.asar"));
  push("D:/DSH/resources/app.asar");
  for (const c of candidates) {
    try {
      if (c && fs.statSync(c).isFile()) return c;
    } catch {
      /* 继续找下一个 */
    }
  }
  return null;
}

/** 返回第一个 JS 对象的结束下标（含），跳过字符串里的花括号。 */
function jsonEnd(buf) {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < buf.length; i++) {
    const c = buf[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (c === 0x5c) escaped = true;
      else if (c === 0x22) inString = false;
      continue;
    }
    if (c === 0x22) inString = true;
    else if (c === 0x7b) depth++;
    else if (c === 0x7d && --depth === 0) return i + 1;
  }
  throw new Error("asar 头没有配平的 JSON 结尾");
}

/**
 * 只读 asar 头，列出 @deepseek-ai 下有哪些包目录。
 * asar = Chromium Pickle：[uint32:4][uint32:payloadSize][uint32:headerSize][JSON…]，
 * JSON 从偏移 16 开始，长度用花括号配平确定。
 */
function listCorePackages(asarPath) {
  const fd = fs.openSync(asarPath, "r");
  try {
    const head = Buffer.alloc(16);
    fs.readSync(fd, head, 0, 16, 0);
    const payloadSize = head.readUInt32LE(4);
    const raw = Buffer.alloc(payloadSize + 16);
    fs.readSync(fd, raw, 0, raw.length, 16);
    const header = JSON.parse(raw.subarray(0, jsonEnd(raw)).toString("utf8"));
    // @deepseek-ai 可能在根 node_modules，也可能在安装子目录（如 dsh/node_modules）下。
    const found = new Set();
    const addFrom = (nodeModules) => {
      for (const name of Object.keys(nodeModules?.files?.["@deepseek-ai"]?.files ?? {})) found.add(name);
    };
    addFrom(header?.files?.node_modules);
    for (const dirent of Object.values(header?.files ?? {})) addFrom(dirent?.files?.node_modules);
    if (found.size === 0) throw new Error("asar 里没有 node_modules/@deepseek-ai");
    return found;
  } finally {
    fs.closeSync(fd);
  }
}

/** 从 patch 里抽出所有 @deepseek-ai/* 包名（含子路径的收窄到包名）。 */
function referencedPackages(patchPath) {
  const text = fs.readFileSync(patchPath, "utf8");
  const names = new Set();
  for (const m of text.matchAll(/@deepseek-ai\/[A-Za-z0-9._-]+/g)) names.add(m[0]);
  return names;
}

const asar = resolveAsar(arg("--dsh"));
if (!asar) {
  console.error("找不到 DSH 的 app.asar；用 --dsh <安装目录或 app.asar> 指定。");
  process.exit(1);
}

const patch = arg("--patch") ?? path.join(SELF, "cordis.patch.yml");
const available = listCorePackages(asar);
const wanted = [...referencedPackages(patch)].sort();
const missing = wanted.filter((name) => !available.has(name.replace("@deepseek-ai/", "")));

console.log(`DSH 安装：${asar}`);
console.log(`自带核心包：${available.size} 个；本 patch 引用：${wanted.length} 个`);
for (const name of wanted) console.log(`  ${missing.includes(name) ? "缺失" : "ok  "} ${name}`);
if (missing.length > 0) {
  console.error(`\n${missing.length} 个引用在本次 DSH 里不存在 —— 这些行会让 agent-preset-registry 把整个模式记成 broken：`);
  for (const name of missing) console.error(`  - ${name}`);
  process.exit(1);
}
console.log("\n全部命中。");
