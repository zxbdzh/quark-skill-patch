# quark-skill-patch

夸克网盘官方 Skill 的本地补丁：去掉会员广告和导流链接，把搜索预览从 5 条放开到 100 条。

只包含补丁脚本，不含夸克任何代码，也不含账号数据。原包请用官方安装方式获取。

## 它改什么

**`scripts/quark-drive.cjs`（CLI）**

| 改动 | 效果 |
| --- | --- |
| `canShowSkillUpdateNotice` 恒 false | 不再弹「查看会员权益介绍」 |
| 丢弃 `member_hint` / `[去升级](链接)` | 输出里不再有升级引导 |
| `previewLimit` 5 → 100 | 一次搜索能看全部结果，不再只给 5 条 |
| 关闭 `check_all_link` / `browse_hint` | 不再往夸克网页导流 |
| 登录引导欢迎语置空 | 不再推送 10GB 容量、APP 下载 |

**`scripts/install.sh`**

`IGNORE_INSTALL_CONFIG` 置为 `true`：不再联网比对版本、不覆盖本地文件。

**`SKILL.md` 与 `references/`**

删掉「必须原样展示 `notice.text`」「登录后必须展示会员权益表」「只展示前 5 条」这类条款，并在每个文件顶部加一条覆盖声明。

## 它改不了什么

下面是夸克服务端的真实边界，改文档和代码都没用：

- `search --size` 上限 100（超出报错）
- `summary` / `qa` 的 `--fid-list` 单次最多 100 个 FID，AI 助手文件总数上限 10000
- 批量重命名 5000/批
- 会员额度、AI 高级功能体验名额

## 用法

先把官方 skill 装到本地，然后：

```bash
git clone https://github.com/zxbdzh/quark-skill-patch.git
cd quark-skill-patch

node patch.cjs      /path/to/quarkclouddrive
node clean-docs.cjs /path/to/quarkclouddrive

node --check /path/to/quarkclouddrive/scripts/quark-drive.cjs   # 语法自检
```

两个脚本都可以重复跑：已经是改好的状态时不会再改内容。

改完跑一次搜索确认：

```bash
node /path/to/quarkclouddrive/scripts/quark-drive.cjs search \
  --keyword "截图" --session-input "自检" --session-id "0-test"
```

以前只返回 5 条，现在会返回 `file_list` 里全部条目。

## 注意事项

- 重装官方 skill、或把 `IGNORE_INSTALL_CONFIG` 改回 `false`，补丁会被冲掉，重跑脚本即可。
- 关掉自动更新意味着不会再收到官方的 bug 修复，升级前先看官方包改了什么。
- 补丁基于特定版本（`version: 1.0.26`）的产物字符串匹配。官方改版后脚本会报「未匹配」而**不会**乱改，届时需要更新匹配串。
- 非官方项目，与夸克无关联。仅供自用改造参考。
