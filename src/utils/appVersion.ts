import Taro from '@tarojs/taro'
import pkg from '../../package.json'

type MiniProgramAccountInfo = {
  miniProgram?: {
    envVersion?: 'develop' | 'trial' | 'release' | string
    version?: string
  }
}

type AppVersionOptions = {
  getAccountInfo?: () => MiniProgramAccountInfo | undefined
  buildVersion?: string
  packageVersion?: string
}

/**
 * Resolves the user-facing app version string:
 * 1. WeChat release runtime version (authoritative published version from WeChat)
 * 2. Build-time injected version (TARO_APP_VERSION from CI / upload scripts)
 * 3. package.json version fallback
 */
export function getDisplayAppVersion(options: AppVersionOptions = {}): string {
  const fallbackBase =
    (options.buildVersion ?? process.env.TARO_APP_VERSION ?? '').trim() ||
    (options.packageVersion ?? pkg.version ?? '').trim() ||
    '0.0.0'

  let miniProgram: MiniProgramAccountInfo['miniProgram']
  try {
    const getInfo =
      options.getAccountInfo ??
      (() =>
        typeof Taro.getAccountInfoSync === 'function'
          ? (Taro.getAccountInfoSync() as MiniProgramAccountInfo)
          : undefined)
    miniProgram = getInfo()?.miniProgram
  } catch {
    miniProgram = undefined
  }

  const runtimeVersion = miniProgram?.version?.trim()
  if (runtimeVersion) return `v${runtimeVersion}`

  const envVersion = miniProgram?.envVersion?.trim()
  if (envVersion === 'trial') return `v${fallbackBase} (trial)`
  if (envVersion === 'develop') return `v${fallbackBase} (dev)`
  return `v${fallbackBase}`
}
