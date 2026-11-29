/**
 * @file: backupFiles.mjs
 * @description: 专注备份逻辑
 * @author: King Monkey
 * @created: 2025-08-05 00:04
 */
import { format } from 'date-fns'
import fs from 'fs-extra'
import path from 'path'

import {
  CONFIG_DIR_NAME,
  CONFIG_FILE_NAME,
  ENV_FILE_NAME,
  getBackupRoot
} from './configPaths.mjs'
import { devLog } from './devLog.mjs'
import { i18nLogNative } from './i18n.mjs'

export async function backupFiles(
  configPath,
  envPath,
  {
    configName = `${CONFIG_DIR_NAME}/${CONFIG_FILE_NAME}`,
    envName = `${CONFIG_DIR_NAME}/${ENV_FILE_NAME}`
  } = {}
) {
  if (!configPath || !envPath) {
    throw new Error('Missing paths')
  }

  const configExists = fs.existsSync(configPath)
  const envExists = fs.existsSync(envPath)

  if (!configExists && !envExists) {
    i18nLogNative('backup.noFilesToBackup')
    return false
  }

  const timestamp = format(new Date(), 'yyyy-MM-dd-HH-mm-ss')
  const backupRoot = getBackupRoot()
  let backupDir = path.join(backupRoot, timestamp)
  let suffix = 2
  while (fs.existsSync(backupDir)) {
    backupDir = path.join(backupRoot, `${timestamp}-${suffix}`)
    suffix += 1
  }

  await fs.ensureDir(backupDir)
  const backedUp = []

  if (await fs.pathExists(configPath)) {
    await fs.copy(configPath, path.join(backupDir, 'config.mjs'))
    backedUp.push(configName)
  }

  if (await fs.pathExists(envPath)) {
    await fs.copy(envPath, path.join(backupDir, '.env.wukong'))
    backedUp.push(envName)
  }

  devLog(`📦 备份成功：${backedUp.join(', ')} → ${backupDir}`)
  i18nLogNative('backup.backupSuccess', { files: backedUp.join(', '), dir: backupDir })
  return true
}
