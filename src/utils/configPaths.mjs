/**
 * @file: wukong-deploy/src/utils/configPaths.mjs
 * @description: 统一解析 wukong-deploy 的配置与环境文件路径，兼容旧路径
 */
import dotenv from 'dotenv'
import fs from 'fs-extra'
import os from 'os'
import path from 'path'

export const CONFIG_DIR_NAME = '.wukong-deploy'
export const CONFIG_FILE_NAME = 'config.mjs'
export const ENV_FILE_NAME = '.env.wukong'
export const GITIGNORE_RULE = '.wukong-deploy/'

export function getBackupRoot() {
  const homeDir = os.homedir()
  if (!homeDir) {
    throw new Error('无法解析用户主目录，备份已取消')
  }
  return path.join(homeDir, CONFIG_DIR_NAME, 'backups')
}

export function getConfigPaths(rootDir = process.cwd()) {
  const dir = path.resolve(rootDir, CONFIG_DIR_NAME)
  const primary = path.join(dir, CONFIG_FILE_NAME)
  const legacy = path.resolve(rootDir, 'config', CONFIG_FILE_NAME)
  const primaryExists = fs.existsSync(primary)
  const legacyExists = fs.existsSync(legacy)
  const usedLegacy = !primaryExists && legacyExists
  let resolved = primary
  if (usedLegacy) resolved = legacy

  return {
    dir,
    primary,
    legacy,
    primaryExists,
    legacyExists,
    usedLegacy,
    exists: primaryExists || legacyExists,
    resolved,
    display: usedLegacy ? `config/${CONFIG_FILE_NAME}` : `${CONFIG_DIR_NAME}/${CONFIG_FILE_NAME}`
  }
}

export function getEnvPaths(rootDir, targetKey) {
  const baseDir = rootDir || process.cwd()
  const dir = path.resolve(baseDir, CONFIG_DIR_NAME)
  const primary = path.join(dir, ENV_FILE_NAME)
  const legacy = path.resolve(baseDir, ENV_FILE_NAME)
  const base = path.resolve(baseDir, '.env')
  const target = targetKey ? path.resolve(baseDir, `.env.${targetKey}`) : null
  const primaryExists = fs.existsSync(primary)
  const legacyExists = fs.existsSync(legacy)
  const baseExists = fs.existsSync(base)
  const targetExists = Boolean(target && fs.existsSync(target))
  const usedLegacy = !primaryExists && legacyExists

  let resolved = primary
  let display = `${CONFIG_DIR_NAME}/${ENV_FILE_NAME}`
  if (primaryExists) {
    resolved = primary
  } else if (legacyExists) {
    resolved = legacy
    display = ENV_FILE_NAME
  } else if (baseExists) {
    resolved = base
    display = '.env'
  }

  return {
    dir,
    primary,
    legacy,
    base,
    target,
    primaryExists,
    legacyExists,
    baseExists,
    targetExists,
    usedLegacy,
    exists: primaryExists || legacyExists || baseExists || targetExists,
    resolved,
    display
  }
}

const warnedLegacyPaths = new Set()

export function shouldWarnLegacy(paths) {
  if (!paths.usedLegacy || warnedLegacyPaths.has(paths.legacy)) return false
  warnedLegacyPaths.add(paths.legacy)
  return true
}

export function loadEnvFiles(rootDir, targetKey) {
  const paths = getEnvPaths(rootDir, targetKey)

  if (paths.baseExists) {
    dotenv.config({ path: paths.base, quiet: true })
  }
  if (paths.primaryExists || paths.legacyExists) {
    dotenv.config({ path: paths.resolved, override: true, quiet: true })
  }
  if (paths.targetExists) {
    dotenv.config({ path: paths.target, override: true, quiet: true })
  }

  return paths
}

export async function migrateLegacyFiles(rootDir = process.cwd()) {
  const config = getConfigPaths(rootDir)
  const env = getEnvPaths(rootDir)
  const migrated = []

  if (config.usedLegacy) {
    await fs.ensureDir(config.dir)
    await fs.copy(config.legacy, config.primary, { overwrite: false })
    migrated.push(`config/${CONFIG_FILE_NAME}`)
  }

  if (env.usedLegacy) {
    await fs.ensureDir(env.dir)
    await fs.copy(env.legacy, env.primary, { overwrite: false })
    migrated.push(ENV_FILE_NAME)
  }

  return migrated
}

export async function ensureGitignoreRule(rootDir = process.cwd(), rule = GITIGNORE_RULE) {
  const gitignorePath = path.resolve(rootDir, '.gitignore')
  const content = (await fs.pathExists(gitignorePath))
    ? await fs.readFile(gitignorePath, 'utf8')
    : ''
  const trimmedRule = rule.replace(/\/$/, '')
  const hasRule = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .some((line) => line === rule || line === trimmedRule || line === `/${trimmedRule}/`)

  if (hasRule) return false

  const separator = content.length > 0 && !content.endsWith('\n') ? '\n' : ''
  await fs.appendFile(gitignorePath, `${separator}${rule}\n`, 'utf8')
  return true
}
