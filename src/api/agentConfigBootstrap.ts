import { agentApi } from './agent'

type AgentConfigResponse = Awaited<ReturnType<typeof agentApi.getConfig>>

export function resolveChatEnabled(config: AgentConfigResponse | null | undefined): boolean {
  return process.env.TARO_ENV === 'weapp'
    ? Boolean(config?.miniappChatEnabled)
    : Boolean(config?.webChatEnabled ?? config?.chatEnabled)
}

let inFlight: Promise<boolean> | null = null
let cached: { enabled: boolean; at: number } | null = null
const CACHE_TTL_MS = 5_000
const BOOTSTRAP_TIMEOUT_MS = 4_000

/**
 * Fires `/api/agent/config` as early as possible (during app bootstrap) so
 * `MainShell` knows whether chat is enabled before painting its initial tab.
 */
export function preloadAgentConfig(force = false): Promise<boolean> {
  if (!force && cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return Promise.resolve(cached.enabled)
  }
  if (!force && inFlight) return inFlight

  let pending: Promise<boolean>
  try {
    pending = agentApi.getConfig().then(config => resolveChatEnabled(config))
  } catch {
    return Promise.resolve(cached?.enabled ?? false)
  }

  const request = Promise.race([
    pending,
    new Promise<boolean>(resolve => {
      setTimeout(() => resolve(cached?.enabled ?? false), BOOTSTRAP_TIMEOUT_MS)
    }),
  ])
    .then(enabled => {
      cached = { enabled, at: Date.now() }
      return enabled
    })
    .catch(() => cached?.enabled ?? false)
    .finally(() => {
      if (inFlight === request) inFlight = null
    })

  inFlight = request
  return request
}

export function resetAgentConfigBootstrap() {
  inFlight = null
  cached = null
}
