# wukong-deploy 发布流程与失败处理

## 一、发布入口

统一用 `yarn release` 发版（保持原有习惯），版本类型通过命令切换：

| 命令 | 说明 |
|------|------|
| `yarn release` / `yarn release:patch` | 发布 patch 版本 |
| `yarn release:minor` | 发布 minor 版本 |
| `yarn release:major` | 发布 major 版本 |
| `yarn release:retry` | 发布失败后重试（不重新升版本） |
| `node scripts/release.mjs patch --dry-run` | 预览发布计划（不改文件、不发布、不推送） |

## 二、正常发布流程

1. **预检**：当前分支必须是 `main`；npm 已登录（`npm whoami`，401 时先执行 `npm login`）。工作区规则：全新发布要求完全干净；有 pending 文件时仅允许 `package.json`、`yarn.lock`、`CHANGELOG.md`、`.release-pending.json` 四处改动。
2. **状态查询**：读取 npm registry 最新版本、本地 `package.json` 版本、git tag、pending 文件。
3. **升版本**：先执行 `yarn lint`，再执行 `standard-version --skip.commit --skip.tag --no-verify`，只修改 `package.json`、`yarn.lock`、`CHANGELOG.md`，不 commit、不打 tag、不 push。
4. **写待发布状态**：生成 `.release-pending.json`，记录目标版本、原版本、基线 commit、创建时间。该文件已被 `.gitignore` 忽略，不进 git、不进发布包。
5. **发布**：提示准备 npm 一次性密码（OTP），按 Enter 后执行 `npm publish`（`prepublishOnly` 自动触发构建）。
6. **收尾**：发布成功后 commit 版本文件（message 为 `chore(release): X.Y.Z`）→ 打 `vX.Y.Z` tag → `git push origin main --follow-tags` → 删除 pending 文件。

关键点：**npm publish 放在 git 操作之前**。这样 OTP 超时等发布失败时，本地还没 commit/tag/push，可以安全重试。

## 三、发布失败后如何处理

核心原则：**保留 pending 文件和已升版本的文件，用 `yarn release:retry` 重试，不要手动删除或回滚。**

| 失败阶段 | 现场状态 | 处理方式 |
|---------|---------|---------|
| 预检失败（未登录 / 分支不对 / 工作区脏） | 未升版本，无 pending 文件 | 未登录先 `npm login`；其余解决后重新 `yarn release` |
| 发布脚本自身有未提交改动（如刚修过 `scripts/release.mjs`） | 有 pending，但工作区检查不通过 | 先单独 `git add scripts/release.mjs && git commit -m "fix: ..."`，再 `yarn release:retry` |
| `npm publish` 失败（OTP 超时、网络错误等） | 版本已升、pending 存在、npm 尚无新版本 | `yarn release:retry`，跳过升版本直接重试发布 |
| 发布成功但收尾失败（commit / tag / push 失败） | 版本已升、pending 存在、npm 已有新版本 | `yarn release:retry`，检测到已发布后自动补做收尾 |
| `release:retry` 但无 pending 文件 | 无待发布状态 | 脚本报错退出，改用 `yarn release` 发起新发布 |
| 目标版本已发布或 tag 已存在 | 脚本已自动回滚版本文件，无 pending | 核对版本后重新 `yarn release` |

`release:retry` 会读取 pending 文件判断：npm 上还没有该版本就重新 `npm publish`；已经发布就只补做 commit/tag/push。两种方式都不会重复升版本，因此不会跳号。

## 四、关于"删除 pending + git checkout 重来"

这是**放弃本次发布、从头再来**的做法，不是失败后的推荐做法。仅在确认要撤销这次版本发布时才这样做：

```bash
rm .release-pending.json
git checkout -- package.json yarn.lock CHANGELOG.md
yarn release
```

注意：
- 不要用 `git checkout .`，它会撤销工作区所有改动，可能误伤其他未提交内容；应精确指定上面三个文件。
- 删除 pending 后再 `yarn release` 会重新升一次版本。因为版本基于 `package.json` 当前版本重新计算，通常仍得到同一个目标版本，不会跳号，但会多一次升版本和 CHANGELOG 生成。
- 如果 npm 上其实已经发布成功（只是收尾失败），**不要**走这条路，直接用 `yarn release:retry` 补收尾即可。

## 五、状态文件说明

`.release-pending.json` 示例：

```json
{
  "version": "1.2.51",
  "previousVersion": "1.2.50",
  "baseCommit": "a1b2c3d...",
  "createdAt": "2026-12-06T09:00:00.000Z"
}
```

只要该文件存在，就表示"版本已升但发布尚未收尾"，此时应优先 `yarn release:retry`。发布成功后脚本会自动删除它。
