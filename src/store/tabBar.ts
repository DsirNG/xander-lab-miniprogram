import { ensureLogin } from '@/store/user'
import { create } from 'zustand'
import Taro from '@tarojs/taro'
import { DEFAULT_FALLBACK_TAB, isTabAllowed, type TabKey } from '@/utils/tabBarRoute'

type TabBarState = {
  active: TabKey
  chatEnabled: boolean
  configLoaded: boolean
  setActive: (active: TabKey) => void
  setChatEnabled: (enabled: boolean) => void
  applyChatConfig: (enabled: boolean, autoOpenChat?: boolean) => void
  refreshVersions: Record<TabKey, number>
  refreshTab: (tab: TabKey) => void
  pendingBlogTag: string | null
  setPendingBlogTag: (tag: string | null) => void
}

export const useTabBarStore = create<TabBarState>(set => ({
  active: DEFAULT_FALLBACK_TAB,
  chatEnabled: false,
  configLoaded: false,
  setActive: active => set({ active }),
  setChatEnabled: enabled =>
    set(state => ({
      chatEnabled: enabled,
      configLoaded: true,
      active: !enabled && state.active === 'chat' ? DEFAULT_FALLBACK_TAB : state.active,
    })),
  applyChatConfig: (enabled, autoOpenChat = false) =>
    set(state => ({
      chatEnabled: enabled,
      configLoaded: true,
      active: !enabled
        ? state.active === 'chat'
          ? DEFAULT_FALLBACK_TAB
          : state.active
        : autoOpenChat && state.active === DEFAULT_FALLBACK_TAB
          ? 'chat'
          : state.active,
    })),
  refreshVersions: {
    chat: 0,
    files: 0,
    article: 0,
    user: 0,
  },
  refreshTab: tab =>
    set(state => {
      return {
        refreshVersions: {
          ...state.refreshVersions,
          [tab]: state.refreshVersions[tab] + 1,
        },
      }
    }),
  pendingBlogTag: null,
  setPendingBlogTag: pendingBlogTag => set({ pendingBlogTag }),
}))

/** Centralized top-level navigation action used by the TabBar and in-panel shortcuts. */
export function navigateToTab(tab: TabKey, vibration: 'light' | 'medium' | 'heavy' = 'light') {
  const state = useTabBarStore.getState()
  if (!isTabAllowed(tab, state.chatEnabled)) return false
  if (tab === 'user' && !ensureLogin(() => navigateToTab(tab, vibration))) return false
  if (state.active === tab) {
    // Refresh the active panel without changing the selected indicator.
    console.log('[TabBar] SAME_TAB_REFRESH', {
      tab,
      version: state.refreshVersions[tab] + 1,
    })
    state.refreshTab(tab)
    void Taro.vibrateShort({ type: vibration }).catch(() => undefined)
    return false
  }

  state.setActive(tab)
  void Taro.vibrateShort({ type: vibration }).catch(() => undefined)
  return true
}
