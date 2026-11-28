import Taro from '@tarojs/taro'
import { t } from '@/i18n'

export interface MiniProgramUpdateManager {
  onCheckForUpdate(callback: (res: { hasUpdate: boolean }) => void): void
  onUpdateReady(callback: () => void): void
  onUpdateFailed(callback: () => void): void
  applyUpdate(): void
}

let boundManager: MiniProgramUpdateManager | null = null
let promptingModal = false

/**
 * Registers WeChat Mini Program background update listeners once per runtime.
 * Whenever WeChat downloads a newer trial or release bundle in the background,
 * prompts the user to restart immediately so stale 24h cached bundles are replaced.
 */
export function setupAppUpdateManager(
  getManager: () => MiniProgramUpdateManager | undefined = () =>
    typeof Taro.getEnv === 'function' &&
    Taro.getEnv() === Taro.ENV_TYPE?.WEAPP &&
    typeof Taro.getUpdateManager === 'function'
      ? (Taro.getUpdateManager() as MiniProgramUpdateManager)
      : undefined,
): void {
  let manager: MiniProgramUpdateManager | undefined
  try {
    manager = getManager()
  } catch {
    return
  }
  if (!manager || boundManager === manager) return
  boundManager = manager

  manager.onCheckForUpdate(() => {
    // WeChat automatically downloads the update in the background when hasUpdate is true.
  })

  manager.onUpdateReady(() => {
    if (promptingModal) return
    promptingModal = true
    void Promise.resolve(
      Taro.showModal({
        title: t('update.title'),
        content: t('update.readyMessage'),
        showCancel: false,
        confirmText: t('update.restartNow'),
      }),
    )
      .then(res => {
        if (res?.confirm) {
          manager.applyUpdate()
        }
      })
      .finally(() => {
        promptingModal = false
      })
  })

  manager.onUpdateFailed(() => {
    void Taro.showToast?.({
      title: t('update.failedToast'),
      icon: 'none',
      duration: 2800,
    })
  })
}

export function resetAppUpdateManagerForTest(): void {
  boundManager = null
  promptingModal = false
}
