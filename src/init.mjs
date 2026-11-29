/**
 * @file: wukong-deploy/src/init.mjs
 * @description:
 * @author: King Monkey
 * @created: 2025-08-02 01:49
 */
import fs from 'fs-extra'

import { backupFiles } from './utils/backupFiles.mjs'
import {
  CONFIG_DIR_NAME,
  CONFIG_FILE_NAME,
  ENV_FILE_NAME,
  ensureGitignoreRule,
  getConfigPaths,
  getEnvPaths,
  migrateLegacyFiles
} from './utils/configPaths.mjs'
import { devLog } from './utils/devLog.mjs'
import {
  generateConfigContent,
  generateConfigPasswordContent
} from './utils/generateConfig.mjs'
import { i18nGetRaw, i18nLogNative } from './utils/i18n.mjs'
import { getLang } from './utils/langDetect.mjs'
import { promptWithSpinnerStop } from './utils/promptWithSpinnerStop.mjs'

const rootDir = process.cwd()

const forceOverwrite =
  process.argv.includes('--force') || process.argv.includes('-f')

export default async function init(spinner) {
  const lang = getLang()

  devLog(`当前工作目录: ${rootDir}`)

  const config = getConfigPaths(rootDir)
  const env = getEnvPaths(rootDir)
  const configPath = config.primary
  const envPath = env.primary

  devLog(`配置文件路径: ${configPath}`)
  devLog(`环境文件路径: ${envPath}`)

  let skipWriteConfig = false
  let skipWriteEnv = false

  const legacyFiles = []
  if (config.usedLegacy) legacyFiles.push(`config/${CONFIG_FILE_NAME}`)
  if (env.usedLegacy) legacyFiles.push(ENV_FILE_NAME)

  if (legacyFiles.length > 0) {
    spinner.stop()
    i18nLogNative('filesExist', { files: legacyFiles.join(', ') })

    const { migrate } = await promptWithSpinnerStop(spinner, [
      {
        type: 'confirm',
        name: 'migrate',
        message: i18nGetRaw('file.confirmMigrate'),
        default: true
      }
    ])

    if (migrate) {
      spinner.start(i18nGetRaw('file.migrating'))
      const migrated = await migrateLegacyFiles(rootDir)
      skipWriteConfig = migrated.includes(`config/${CONFIG_FILE_NAME}`)
      skipWriteEnv = migrated.includes(ENV_FILE_NAME)
      i18nLogNative('file.migrated', { files: migrated.join(', ') })
    }
  }

  const configExists = await fs.pathExists(configPath)
  const envExists = await fs.pathExists(envPath)
  const willWriteConfig = !skipWriteConfig
  const willWriteEnv = !skipWriteEnv
  const existingTargets = []
  if (willWriteConfig && configExists) {
    existingTargets.push(`${CONFIG_DIR_NAME}/${CONFIG_FILE_NAME}`)
  }
  if (willWriteEnv && envExists) {
    existingTargets.push(`${CONFIG_DIR_NAME}/${ENV_FILE_NAME}`)
  }

  if (existingTargets.length > 0 && !forceOverwrite) {
    spinner.stop()
    i18nLogNative('filesExist', { files: existingTargets.join(', ') })

    const { overwrite } = await promptWithSpinnerStop(spinner, [
      {
        type: 'confirm',
        name: 'overwrite',
        message: i18nGetRaw('file.confirmOverwrite'),
        default: false
      }
    ])

    if (!overwrite) {
      i18nLogNative('cancelInit')
      process.exit(1)
      return
    }
    await backupFiles(configPath, envPath, {
      configName: `${CONFIG_DIR_NAME}/${CONFIG_FILE_NAME}`,
      envName: `${CONFIG_DIR_NAME}/${ENV_FILE_NAME}`
    })
  }

  if (willWriteConfig || willWriteEnv) {
    spinner.start(i18nGetRaw('file.overwriting'))
    await fs.ensureDir(config.dir)
    devLog(`创建配置目录: ${config.dir}`)

    if (willWriteConfig) {
      devLog(`写入配置文件: ${configPath}`)
      await fs.writeFile(configPath, generateConfigContent(lang))
    }
    if (willWriteEnv) {
      devLog(`写入环境文件: ${envPath}`)
      await fs.writeFile(envPath, generateConfigPasswordContent(lang))
    }
  }

  if (await ensureGitignoreRule(rootDir)) {
    i18nLogNative('file.gitignoreAdded')
  }

  devLog(`配置文件创建状态: ${(await fs.pathExists(configPath)) ? '成功' : '失败'}`)
  devLog(`环境文件创建状态: ${(await fs.pathExists(envPath)) ? '成功' : '失败'}`)
  devLog(`✅ 已生成 ${configPath} 和 ${envPath} 文件`)
}
