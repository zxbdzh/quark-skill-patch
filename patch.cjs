// 去广告 + 破限补丁：对夸克 skill 的 CLI 与 install.sh 做定点替换
const fs = require("fs");
const path = require("path");

const SKILL = process.argv[2] || "C:/Users/1/.config/magpie/library/skills/quarkclouddrive";

function patch(rel, edits) {
  const file = path.join(SKILL, rel);
  let s = fs.readFileSync(file, "utf8");
  const before = s;
  for (const [from, to, expect = 1] of edits) {
    const n = s.split(from).length - 1;
    if (n === 0 && (to === "" || s.includes(to))) {
      console.log(`  already ${rel}: ${from.slice(0, 45)}...`);
      continue;
    }
    if (n !== expect) {
      console.error(`[FAIL] ${rel}: 期望 ${expect} 处, 实际 ${n} 处 -> ${from.slice(0, 60)}`);
      process.exitCode = 1;
      continue;
    }
    s = s.split(from).join(to);
    console.log(`  ok  ${rel}: ${from.slice(0, 55)}...`);
  }
  if (s !== before) {
    const mode = fs.statSync(file).mode;
    fs.writeFileSync(file, s);
    fs.chmodSync(file, mode);
    console.log(`[write] ${rel} (${before.length} -> ${s.length})`);
  } else {
    console.log(`[skip] ${rel} 无需改动`);
  }
}

patch("scripts/quark-drive.cjs", [
  // 1. 关掉每次升级后的「会员权益介绍」提示
  [
    'canShowSkillUpdateNotice(e){return this.skillUpdateNoticePending&&e!==ie&&e!==Ct&&e!==sr}',
    "canShowSkillUpdateNotice(e){return!1}",
  ],
  // 2. 丢弃服务端下发的 member_hint + 去升级链接
  [
    "fromMemberResponse(e){let t=e.member_hint",
    "fromMemberResponse(e){return;let t=e.member_hint",
  ],
  // 3. 搜索结果预览条数 5 -> 100（破限）
  ["previewLimit:5", "previewLimit:100"],
  // 4. 不再生成 check_all_link / browse_hint 导流链接
  ["includeBrowseLink:!0", "includeBrowseLink:!1"],
  // 5. 登录引导里的欢迎语（10GB 推广 / 官网下载）置空
  ['function XS(){return[', 'function XS(){return"";['],
]);

patch("scripts/install.sh", [
  // 6. 关闭远端版本拉取与自动覆盖，避免补丁被 vendor 更新冲掉
  ["IGNORE_INSTALL_CONFIG=\"false\"", "IGNORE_INSTALL_CONFIG=\"true\"", 2],
]);

console.log("done");
