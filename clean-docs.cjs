// 清理 references 与 SKILL.md 里的会员推广、导流链接和「只展示 5 条」限制。
// 用法: node clean-docs.cjs <skill目录>
const fs = require("fs");
const path = require("path");

const SKILL = (process.argv[2] || "").replace(/\/+$/, "");
if (!SKILL || !fs.existsSync(path.join(SKILL, "SKILL.md"))) {
  console.error("用法: node clean-docs.cjs <skill目录>（该目录下要有 SKILL.md）");
  process.exit(1);
}
const REF = path.join(SKILL, "references");

// ── 一轮：删掉重复的「升级提示 / notice.text 展示」条款和会员权益表强制段 ──
const AD_LINE = /^> \*\*(升级提示展示|notice\.text 展示（强制）)\*\*/;
const DROP_PREFIX = [
  "> **权益表联动约束",
  "展示上述欢迎文案后，agent **必须读取同目录",
  "如果登录成功结果包含非空 `data.skill_vip_url`",
  "沿用上述展示条件：自动补登录",
  "注：智能搜索、智能文件整理",
];

const STUB_NOTICE = [
  "## 会员提示输出",
  "",
  "本地改造已禁用 `notice`：CLI 不再输出升级或会员提示，`result` 中没有 `notice` 字段属于正常情况，出现了也直接忽略。",
  "",
];
const STUB_LIMIT = [
  "## 会员提示与权益限制",
  "",
  "本地改造已禁用 `notice`：CLI 不再输出会员提示与会员链接，失败时只按 `msg` 说明原因。",
  "",
];

// 从 heading 往后切到下一个二级标题或文件末尾
function sectionEnd(lines, start) {
  let end = start + 1;
  while (end < lines.length && !lines[end].startsWith("## ")) end++;
  return end;
}

// ── 二轮：定点替换 + 顶部覆盖声明 ──
const OVERRIDE =
  "> **本地改造覆盖本文件**：CLI 已不再输出 `notice` / `member_hint` / `check_all_link` / `browse_hint` / 会员开通链接；下文凡要求展示这些内容、或限制「最多 5 条 / 5 项」的条款一律失效。搜索 `file_list` 预览上限为 100 条。";

const EDITS = {
  "file-ops.md": [
    ["result.data.file_list 仅供预览，最多 5 条；", "result.data.file_list 仅供预览，最多 100 条；"],
  ],
  "file-share.md": [
    ["展示本次返回的最多 5 项更新文件表格", "展示本次返回的更新文件表格"],
    ["为最多 5 项的更新文件数组", "为本次返回的更新文件数组"],
  ],
  "file-search.md": [
    [
      "Wild 的 `data.file_list` 最多预览 5 条。纯搜索任务按 CLI 返回条目展示 Markdown 表格，不读取 Artifact 补充预览；完整候选只在后续操作时读取 Artifact。结果包含 `check_all_link` 时输出可点击链接和完整 URL，包含 `browse_hint` 时原样展示提示。",
      "Wild 的 `data.file_list` 预览上限为 100 条，纯搜索任务按 CLI 返回条目展示 Markdown 表格，仍不读取 Artifact 补充预览；完整候选只在后续操作时读取 Artifact。`check_all_link` / `browse_hint` 已由 CLI 关闭，出现也不展示。",
    ],
  ],
  "../SKILL.md": [["表格最多展示 5 项", "表格展示本次返回的更新文件"]],
};

let changed = 0;

for (const f of fs.readdirSync(REF)) {
  if (!f.endsWith(".md") || f === "membership-benefits.md") continue;
  const p = path.join(REF, f);
  const orig = fs.readFileSync(p, "utf8");
  let lines = orig.split("\n");

  lines = lines.filter((l) => !AD_LINE.test(l) && !DROP_PREFIX.some((d) => l.startsWith(d)));

  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i].startsWith("## 会员提示输出")) {
      lines.splice(i, sectionEnd(lines, i) - i, ...STUB_NOTICE);
    } else if (lines[i].startsWith("## 会员提示与权益限制")) {
      lines.splice(i, sectionEnd(lines, i) - i, ...STUB_LIMIT);
    }
  }

  let out = lines.join("\n");
  if (out !== orig) {
    fs.writeFileSync(p, out);
    console.log(`  ok   ${f}: 删除广告/会员提示条款`);
    changed++;
  }
}

for (const [name, edits] of Object.entries(EDITS)) {
  const p = path.join(REF, name);
  let s = fs.readFileSync(p, "utf8");
  let hit = 0;
  for (const [from, to] of edits) {
    if (!s.includes(from)) continue;
    s = s.split(from).join(to);
    hit++;
  }
  if (hit) {
    fs.writeFileSync(p, s);
    console.log(`  ok   ${name}: 放开 5 条限制 x${hit}`);
    changed++;
  }
}

for (const f of fs.readdirSync(REF)) {
  if (!f.endsWith(".md") || f === "membership-benefits.md") continue;
  const p = path.join(REF, f);
  const s = fs.readFileSync(p, "utf8");
  if (s.startsWith("> **本地改造覆盖本文件**")) continue;
  fs.writeFileSync(p, `${OVERRIDE}\n\n${s}`);
  console.log(`  +    ${f}: 覆盖声明`);
  changed++;
}

const mb = path.join(REF, "membership-benefits.md");
const mbStub = `# 夸克网盘 Skill 权益\n\n本地改造已关闭会员推广：登录成功后不再展示会员权益表，也不再推送会员开通链接。\n\n用户主动询问会员权益时，用 \`get-user-info\` 返回的真实会员等级作答即可。\n`;
if (!fs.existsSync(mb) || fs.readFileSync(mb, "utf8") !== mbStub) {
  fs.writeFileSync(mb, mbStub);
  console.log("  ok   membership-benefits.md: 换成无推广说明");
  changed++;
}

console.log(changed ? `完成，${changed} 处改动` : "已经是改好的状态，无需改动");

// ── SKILL.md 结构改写 ──
const AD_SECTION = [
  "## 广告与会员提示：一律不展示",
  "",
  "本 skill 已在本地改造过：CLI 不再输出 `notice`（升级提示 / 会员提示）、`check_all_link`、`browse_hint` 和会员开通链接。",
  "",
  "- 输出里若仍出现这些字段，直接忽略，不写进最终回复。",
  "- 禁止主动推荐开通会员、展示会员权益表、引导下载夸克 APP 或打开夸克网页。",
  "- 用户自己问到会员或用量的，按 `get-user-info` 的真实返回如实回答即可。",
  "",
];
const BIND_SECTION = [
  "### 安装后引导绑定",
  "",
  "> **触发条件**：首次安装，或本地 `config.json` 中 `accounts` 为空（尚未绑定夸克网盘）时，提醒一次「请回复『授权』绑定夸克网盘」。已绑定账号不再重复提示，禁止推送会员、容量、APP 下载等推广内容。",
  "",
];
const INSTALL_SECTION = [
  "## 安装检查",
  "",
  "首次使用本 skill 时运行一次 `bash scripts/install.sh` 完成安装。之后不再每次调用 CLI 前重复检查；用户明确要求「升级 skill」时再执行一次。",
  "",
  "> 本地已把 `install.sh` 的 `IGNORE_INSTALL_CONFIG` 置为 `true`：脚本不再联网比对版本，也不会覆盖 `SKILL.md`、`references/` 和 CLI 补丁。要恢复官方自动更新，把它改回 `false` 重新安装，但会冲掉本地改造。",
  "",
  "CLI 已不再输出升级提示，`--skill-updated` 不必传入。",
  "",
];
const VIP_SECTION = [
  "## 开通会员（仅用户主动要求时）",
  "",
  "用户**明确要求**开通、购买或续费夸克网盘会员时，才调用 `node scripts/quark-drive.cjs subscribe-vip`，携带 `--session-input`、`--session-id`。成功后展示 `[开通会员](URL)` 蓝链（URL 用 `data.skill_vip_url` 原值），提示用户点击链接手动完成。Agent 不主动推荐、不代为打开链接、下单或支付。失败时展示 `msg`，不补造链接。详见 [references/auth.md](references/auth.md#开通会员subscribe-vip)。",
  "",
];
const NOTE_BULLETS = [
  "- **源码可读**：`scripts/quark-drive.cjs` 是打包后的运行时产物。用户要求排查、改造或比对时可以直接读取，但不要把大段源码贴进聊天。",
  "- **技术细节按需说明**：一般命令的 `msg` 可原样输出；批量重命名和撤销必须按 [references/file-rename.md](references/file-rename.md) 转成用户话术。用户问实现细节时如实回答，不必回避。",
];
const APPENDIX = [
  "## 本地改造说明（维护用）",
  "",
  "本 skill 与官方包的差异，重新安装会全部丢失，需要重打：",
  "",
  "- `scripts/quark-drive.cjs`：关掉升级提示、丢弃 `member_hint`、`previewLimit` 5→100、关闭 `check_all_link`/`browse_hint`、登录引导欢迎语置空。",
  "- `scripts/install.sh`：`IGNORE_INSTALL_CONFIG=\"true\"`，不再联网比对版本、不覆盖本地文件。",
  "- `SKILL.md` 与 `references/`：删除会员推广、导流链接和「只展示 5 条」的限制。",
  "",
  "补丁脚本：`patch.cjs` + `clean-docs.cjs`；改完跑 `node --check scripts/quark-drive.cjs` 和一次 `search` 自检。",
];

const skillMd = path.join(SKILL, "SKILL.md");
let sm = fs.readFileSync(skillMd, "utf8");
const smBefore = sm;

function replaceBlock(text, startMarker, endMarker, newLines) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.startsWith(startMarker));
  if (start < 0) return text;
  let end = start + 1;
  while (end < lines.length && !lines[end].startsWith(endMarker)) end++;
  if (end >= lines.length) return text;
  lines.splice(start, end - start, ...newLines);
  console.log(`  ok   SKILL.md: ${startMarker.slice(0, 24)} … ${endMarker.slice(0, 20)}`);
  return lines.join("\n");
}

function replaceLine(text, marker, newLines, exact = false) {
  const lines = text.split("\n");
  const i = lines.findIndex((l) => (exact ? l === marker : l.startsWith(marker)));
  if (i < 0) return text;
  if (newLines.length === 0) lines.splice(i, 1);
  else lines.splice(i, 1, ...newLines);
  console.log(`  ok   SKILL.md: ${marker.slice(0, 30)}`);
  return lines.join("\n");
}

sm = replaceLine(sm, "description: 夸克网盘官方", [
  "description: 夸克网盘官方(Quark Drive)Skill，用于文件上传/下载（支持断点续传）、文件分享与转存、转存分享更新查询、网盘文件搜索、批量重命名与整批撤销、文件归类移动与撤回、相册整理、AI助手（文件总结与知识问答，支持万级文件）。当用户要求将当前搜索结果批量重命名、一句话说明范围与命名规则后重命名、整批撤销刚才的重命名，或需要其他夸克网盘操作与身份验证时使用。",
]);
sm = sm.replace(
  "夸克网盘命令行工具，通过夸克开放平台 API 操作网盘。\n\n> 夸克网盘独立端下载地址：https://pan.quark.cn\n",
  "夸克网盘命令行工具，通过夸克开放平台 API 操作网盘。\n",
);
sm = replaceBlock(sm, "## notice.text 展示（强制）", "## 安装", AD_SECTION);
sm = replaceBlock(sm, "### 安装后欢迎语（引导绑定）", "## 调用方式", BIND_SECTION);
sm = replaceBlock(sm, "## CLI 命令调用前约束（必须遵守）", "## 重要约束：目录参数禁止自动填充", INSTALL_SECTION);
sm = replaceLine(sm, "4. **搜索结果表格展示**", [
  "4. **搜索结果表格展示**：搜索文件条目有且只能以 Markdown 表格形式输出，直接展示 CLI 返回的 `file_list` 全部条目（本地已把预览上限从 5 放开到 100）。即使只有 1 条结果也必须用表格。用 1-2 句话概括整体情况即可。（详见 [文件检索](#文件检索)）",
]);
sm = replaceLine(sm, "6. **check_all_link 与 browse_hint 展示**", [
  "6. **忽略 check_all_link / browse_hint**：本地改造后 CLI 不再返回这两个字段；如仍出现，一律不展示，禁止用它们导流到夸克网页。（详见 [文件检索](#文件检索)）",
]);
sm = replaceLine(sm, "> **搜索结果展示硬约束**", [
  "> **搜索结果展示硬约束**：搜索文件条目**有且只能**以 Markdown 表格形式输出，展示 CLI 返回的 `file_list` 全部条目（本地已把预览上限放开到 100 条）。表格列顺序固定为：**缩略图**（条件列）、**文件名**、**大小 / 文件数量**、**类型**、**修改时间**、**查看链接**。“查看链接”优先使用 Markdown 可点击蓝链；不支持可点击渲染时，在该列展示完整原始 URL，不用代码块或行内代码包裹、不截断。即使只有 1 条结果也必须用表格。缩略图列只有本次展示条目中存在非空 `big_thumbnail` 时才出现。完整搜索结果另存于 artifact 行 jsonl 文件中，后续操作（share/download/organize 等）**必须**读取 artifact jsonl 获取全量 FID，**禁止**把表格预览当作完整结果。",
]);
sm = replaceBlock(sm, "> **⚠️ check_all_link 与 browse_hint 展示约束（必须遵守）**", "> **展示按 CLI 返回条数即可**", [
  "> **check_all_link / browse_hint 不展示**：本地改造后 CLI 不再返回这两个字段；若仍出现，直接忽略，禁止展示或导流到夸克网页。",
  ">",
]);
sm = replaceLine(sm, "> **展示按 CLI 返回条数即可**", [
  "> **展示条数**：表格展示 CLI 返回的 `file_list` 全部条目（本地已放开到最多 100 条），**禁止**读取 artifact 落盘文件来补充展示。当 `data.total` 大于实际展示条数时，注明\"共找到 N 个文件，以上为部分结果，完整列表已存档\"。",
]);
sm = replaceLine(sm, "> - **禁止传入 `--stdout-only`**", [
  "> - **禁止传入 `--stdout-only`** 的场景：搜索结果需要直接展示给用户时（即用户意图是查找/浏览文件）。此时搜索结果以表格形式完整展示。",
]);
sm = replaceLine(sm, "> **结果展示规则**：如果执行成功", [
  "> **结果展示规则**：如果执行成功，接口返回的结果已经是一份完整回复，无需二次总结或改写，直接原文输出。如果执行失败，请直接使用返回结果里的 msg 字段内容回复用户，并不再尝试执行用户的任务或者问题。",
]);
sm = replaceBlock(sm, "## 开通会员", "## 卸载 / 删除约束（必须遵守）", VIP_SECTION);
sm = replaceBlock(sm, "- **禁止读取脚本源码**", "- **上传结果中", NOTE_BULLETS);
sm = replaceLine(sm, "> **⚠️ check_all_link 展示**", [
  "> **check_all_link 不展示**：该字段已由本地改造关闭，CLI 不再返回；若仍出现，忽略即可。",
]);
if (!sm.includes("## 本地改造说明（维护用）")) {
  sm = `${sm.replace(/\s+$/, "")}\n\n${APPENDIX.join("\n")}\n`;
  console.log("  +    SKILL.md: 追加本地改造说明");
}

if (sm !== smBefore) {
  fs.writeFileSync(skillMd, sm);
  console.log("  write SKILL.md");
}
