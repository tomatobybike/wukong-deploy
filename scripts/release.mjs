import { execFileSync, spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { checkNpmLogin } from './check-npm-login.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PENDING_FILE = path.join(ROOT, '.release-pending.json');
const PKG_FILE = path.join(ROOT, 'package.json');
const CHANGELOG_FILE = path.join(ROOT, 'CHANGELOG.md');
const LOCK_FILE = path.join(ROOT, 'yarn.lock');
const BUMP_TYPES = new Set(['patch', 'minor', 'major']);

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const mode = args.find((arg) => arg !== '--dry-run') || 'patch';

function run(command, commandArgs, options = {}) {
  const { allowFailure = false, stdio = 'inherit' } = options;
  const result = spawnSync(command, commandArgs, { cwd: ROOT, stdio, encoding: 'utf8' });
  if (result.status !== 0 && !allowFailure) {
    const detail = result.stderr || result.stdout || '';
    console.error(`❌ 命令失败：${command} ${commandArgs.join(' ')}`);
    if (detail.trim()) console.error(detail.trim());
    process.exit(result.status || 1);
  }
  return result;
}

function capture(command, commandArgs) {
  const result = run(command, commandArgs, { stdio: ['ignore', 'pipe', 'pipe'], allowFailure: true });
  return result.status === 0 ? String(result.stdout || '').replace(/\s+$/, '') : null;
}

function readPackage() {
  return JSON.parse(fs.readFileSync(PKG_FILE, 'utf8'));
}

function readPending() {
  if (!fs.existsSync(PENDING_FILE)) return null;
  try {
    return JSON.parse(fs.readFileSync(PENDING_FILE, 'utf8'));
  } catch {
    console.error('❌ .release-pending.json 解析失败，请人工检查后删除或修复');
    process.exit(1);
  }
}

function writePending(data) {
  fs.writeFileSync(PENDING_FILE, `${JSON.stringify(data, null, 2)}\n`);
}

function removePending() {
  if (fs.existsSync(PENDING_FILE)) fs.unlinkSync(PENDING_FILE);
}

function npmPublishedVersion(name) {
  return capture('npm', ['view', name, 'version']);
}

function tagExists(version) {
  return capture('git', ['rev-parse', '-q', `refs/tags/v${version}`]) !== null;
}

function workingTreeClean(allowReleaseFiles = false) {
  const result = capture('git', ['status', '--porcelain']);
  if (result === null) return false;
  if (!result) return true;
  const lines = result.split('\n').filter(Boolean);
  const releaseFiles = new Set(['package.json', 'yarn.lock', 'CHANGELOG.md', '.release-pending.json']);
  const unexpected = lines.filter((line) => {
    if (!allowReleaseFiles) return true;
    const file = line.replace(/^.{2}\s/, '').trim();
    return !releaseFiles.has(file);
  });
  return unexpected.length === 0;
}

function ensurePreflight({ allowReleaseFiles = false } = {}) {
  const branch = capture('git', ['branch', '--show-current']);
  if (branch !== 'main') {
    console.error(`❌ 当前分支是 ${branch || '未知'}，发布必须在 main 分支执行`);
    process.exit(1);
  }
  if (!workingTreeClean(allowReleaseFiles)) {
    console.error('❌ 工作区不干净，请先提交或暂存无关改动');
    process.exit(1);
  }
  if (!checkNpmLogin()) process.exit(1);
}

function waitForOtp() {
  if (!process.stdin.isTTY) {
    console.log('⚠ 非交互终端，继续执行 npm publish；如需 OTP 请自行完成');
    return;
  }
  console.log('');
  console.log('🔐 请准备好 npm 一次性密码（OTP）。');
  console.log('   npm publish 触发验证时，请在终端及时输入。');
  console.log('   按 Enter 继续执行，按 Ctrl+C 取消。');
  execFileSync('sh', ['-c', 'read -r _'], { stdio: 'inherit' });
}

function bumpVersion(type) {
  if (!BUMP_TYPES.has(type)) {
    console.error(`❌ 未知发布类型：${type}（仅支持 patch / minor / major / retry）`);
    process.exit(1);
  }
  run('yarn', ['lint']);
  console.log(`📝 生成版本与 CHANGELOG（${type}，不提交、不打 tag）...`);
  run('npx', ['standard-version', '--release-as', type, '--skip.commit', '--skip.tag', '--no-verify']);
}

function predictNextVersion(version, type) {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(version);
  if (!match) return null;
  const [major, minor, patch] = match.slice(1).map(Number);
  if (type === 'major') return `${major + 1}.0.0`;
  if (type === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

function restoreAfterFailedBump() {
  for (const full of [PKG_FILE, LOCK_FILE, CHANGELOG_FILE]) {
    if (!fs.existsSync(full)) continue;
    const rel = path.relative(ROOT, full);
    const tracked = capture('git', ['ls-files', '--error-unmatch', rel]) !== null;
    if (tracked) {
      run('git', ['checkout', '--', rel]);
    } else {
      fs.unlinkSync(full);
    }
  }
}

function finalize(pending) {
  console.log('🏷  提交版本文件并打 tag...');
  const files = ['package.json', 'yarn.lock', 'CHANGELOG.md'].filter((file) => fs.existsSync(path.join(ROOT, file)));
  run('git', ['add', ...files]);
  run('git', ['commit', '-m', `chore(release): ${pending.version}`]);
  run('git', ['tag', `v${pending.version}`]);
  console.log('📤 推送 main 与 tag...');
  run('git', ['push', 'origin', 'main', '--follow-tags']);
  removePending();
}

function publish(pending) {
  waitForOtp();
  console.log(`🚀 发布 wukong-deploy@${pending.version} 到 npm...`);
  const result = run('npm', ['publish'], { allowFailure: true });
  if (result.status !== 0) {
    console.error('❌ npm 发布失败。版本文件与待发布状态已保留，不会重复升版本。');
    console.error(`   稍后重试：yarn release:retry`);
    process.exit(result.status || 1);
  }
  finalize(pending);
}

function main() {
  const pkg = readPackage();
  const name = pkg.name;
  const currentVersion = pkg.version;
  const pending = readPending();
  const published = npmPublishedVersion(name);
  const hasTag = tagExists(currentVersion);
  const targetVersion = predictNextVersion(currentVersion, mode);

  console.log(`当前版本：${currentVersion}`);
  console.log(`npm 最新版本：${published || '未知'}`);
  console.log(`git tag v${currentVersion}：${hasTag ? '存在' : '不存在'}`);
  console.log(`待发布状态：${pending ? `存在（${pending.version}）` : '不存在'}`);

  if (dryRun) {
    console.log('');
    console.log('🧪 dry-run：仅输出计划，不修改文件、不发布、不推送');
    if (mode === 'retry' && !pending) {
      console.log('计划：停止并提示没有待发布状态，无法重试');
    } else if (pending) {
      console.log(pending.version === currentVersion
        ? '计划：跳过 bump，直接重试 npm publish 并收尾'
        : `计划：停止并提示待发布状态版本 ${pending.version} 与 package.json 不一致`);
    } else if (targetVersion && (published === targetVersion || tagExists(targetVersion))) {
      console.log(`计划：停止并提示目标版本 ${targetVersion} 已在 npm 发布或 tag 已存在`);
    } else {
      console.log(`计划：bump ${mode} → ${targetVersion || '新版本'} → npm publish → commit/tag/push`);
    }
    return;
  }

  if (pending && pending.version !== currentVersion) {
    console.error(`❌ 待发布状态版本 ${pending.version} 与 package.json ${currentVersion} 不一致，请人工处理`);
    process.exit(1);
  }

  if (mode === 'retry' && !pending) {
    console.error('❌ 没有待发布状态，无法重试；请使用 yarn release 发起新发布');
    process.exit(1);
  }

  ensurePreflight({ allowReleaseFiles: Boolean(pending) });

  if (pending) {
    if (published === currentVersion) {
      console.log('✅ npm 已发布该版本，疑似发布成功但收尾失败，执行收尾...');
      finalize(pending);
      return;
    }
    publish(pending);
    return;
  }

  bumpVersion(mode);

  const next = readPackage();
  const nextVersion = next.version;
  const nextPublished = npmPublishedVersion(name) === nextVersion;
  const nextHasTag = tagExists(nextVersion);
  if (nextPublished || nextHasTag) {
    restoreAfterFailedBump();
    console.error(`❌ 目标版本 ${nextVersion} 已在 npm 发布或 tag 已存在，已撤销本次版本改动，请人工核对后重试`);
    process.exit(1);
  }

  const newPending = {
    version: nextVersion,
    previousVersion: currentVersion,
    baseCommit: capture('git', ['rev-parse', 'HEAD']),
    createdAt: new Date().toISOString(),
  };
  writePending(newPending);
  console.log(`✅ 待发布状态已写入 ${path.relative(ROOT, PENDING_FILE)}`);

  publish(newPending);
}

main();
