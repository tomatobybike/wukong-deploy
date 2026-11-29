/**
 * @file: config-loader.mjs
 * @description:
 * @author: King Monkey
 * @created: 2025-08-01 15:00
 */
import {
  CONFIG_DIR_NAME,
  CONFIG_FILE_NAME,
  getConfigPaths,
  shouldWarnLegacy
} from './configPaths.mjs'
import { devLog } from './devLog.mjs'
import { i18nError, i18nLogNative } from './i18n.mjs'
import { pathToFileUrl } from './pathToFileUrl.mjs'

export async function getServerList() {
  const rootDir = process.cwd()
  const configPaths = getConfigPaths(rootDir)
  const configFile = configPaths.resolved

  devLog(`配置加载器 - 工作目录: ${rootDir}`)
  devLog(`配置加载器 - 配置文件路径: ${configFile}`)

  if (!configPaths.exists) {
    i18nError('configFileNotExist', { file: configFile })
    return []
  }
  if (shouldWarnLegacy(configPaths)) {
    i18nLogNative('path.legacyConfig', [
      `config/${CONFIG_FILE_NAME}`,
      `${CONFIG_DIR_NAME}/${CONFIG_FILE_NAME}`
    ])
  }

  try {
    devLog(`尝试导入配置文件: ${configFile}`)

    // 将路径转换为URL格式，确保Windows兼容性
    const configFileUrl = pathToFileUrl(configFile)
    devLog(`配置文件URL: ${configFileUrl}`)

    const config = await import(configFileUrl)
    const { servers } = config.default || {}

    if (!servers) {
      i18nError('configNoServers')

      return []
    }

    const serverList = Object.entries(servers).map(([key, value]) => ({
      key, // 'test'、'dev'、'prod'
      ...value // name, host, ...
    }))

    devLog(`找到${serverList.length}个服务器配置`)

    return serverList || []
  } catch (error) {
    // console.error(`加载配置文件失败: ${error.message}`)
    i18nError('configLoadFail', { msg: error.message })
    i18nError('checkConfig')
    process.exit(1)
    // console.error(error.stack)
    // return []
  }
}
