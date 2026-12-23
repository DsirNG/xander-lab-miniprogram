import { getDrawerTravel } from '@/utils/drawerGeometry'
import type { CSSProperties } from 'react'
import { DrawerMotionView } from '@/components/DrawerMotionView'
import { ThemeView } from '@/components/ThemeView'
import { hasSession, useSessionVersion } from '@/utils/privateCache'
import { ensureLogin } from '@/store/user'
import { View } from '@tarojs/components'
import { useDidShow, useLoad } from '@tarojs/taro'
import { useEffect, useRef, useState } from 'react'
import { preloadAgentConfig } from '@/api/agentConfigBootstrap'
import { TabBar } from '@/components/TabBar'
import { useTabBarStore } from '@/store/tabBar'
import { useChatKeyboard } from '@/store/chatKeyboard'
import {
  DEFAULT_FALLBACK_TAB,
  isTabAllowed,
  isWeappMinimalShell,
  TAB_ITEMS,
  type TabKey,
} from '@/utils/tabBarRoute'
import { ChatPanel } from './panels/ChatPanel'
import type { ChatDrawerPhase } from '@/features/chat/ChatContent'
import { ProfilePanel } from './panels/ProfilePanel'
import { FilesPanel } from './panels/FilesPanel'
import { BlogPanel } from './panels/BlogPanel'
import './index.scss'

function isTabKey(value?: string): value is TabKey {
  return TAB_ITEMS.some(item => item.key === value)
}

export default function MainPage() {
  const minimalWeapp = isWeappMinimalShell()
  const session = useSessionVersion()
  const signedIn = hasSession()
  const active = useTabBarStore(state => state.active)
  const chatEnabled = useTabBarStore(state => state.chatEnabled)
  const configLoaded = useTabBarStore(state => state.configLoaded)
  const setActive = useTabBarStore(state => state.setActive)
  const applyChatConfig = useTabBarStore(state => state.applyChatConfig)
  const refreshVersions = useTabBarStore(state => state.refreshVersions)
  const [visited, setVisited] = useState<Set<TabKey>>(() => new Set([active]))
  const [initialBlogTag, setInitialBlogTag] = useState('')
  const [drawerTravel, setDrawerTravel] = useState(getDrawerTravel)
  const [drawerPhase, setDrawerPhase] = useState<ChatDrawerPhase>('closed')
  const [pageShowCount, setPageShowCount] = useState(0)
  const pageShowCountRef = useRef(0)
  const renderCountRef = useRef(0)
  const explicitTabRef = useRef(false)
  const autoOpenedChatRef = useRef(false)
  renderCountRef.current += 1

  console.log('[MainShell] RENDER', {
    active,
    visited: Array.from(visited),
    renderCount: renderCountRef.current,
  })

  const syncAgentConfig = (force = false) => {
    if (minimalWeapp) return
    void preloadAgentConfig(force)
      .then(enabled => {
        const shouldAutoOpen =
          enabled &&
          process.env.TARO_ENV !== 'weapp' &&
          !explicitTabRef.current &&
          !autoOpenedChatRef.current
        if (shouldAutoOpen) autoOpenedChatRef.current = true
        applyChatConfig(enabled, shouldAutoOpen)
      })
      .catch(() => {
        applyChatConfig(false, false)
      })
  }

  useEffect(() => {
    console.log('[MainShell] MOUNT')

    return () => {
      console.log('[MainShell] UNMOUNT')
    }
  }, [])

  useEffect(() => {
    if (minimalWeapp) return
    syncAgentConfig(session > 0)
  }, [minimalWeapp, session])

  useEffect(() => {
    console.log('[MainShell] ACTIVE_CHANGE', { active })
  }, [active])

  useDidShow(() => {
    if (!minimalWeapp) {
      setDrawerTravel(getDrawerTravel())
      syncAgentConfig(true)
    }
    pageShowCountRef.current += 1
    const next = pageShowCountRef.current
    console.log('[MainShell] PAGE_SHOW', { count: next })
    setPageShowCount(next)
  })

  const markVisited = (tab: TabKey) => {
    setVisited(previous => {
      if (previous.has(tab)) return previous
      const next = new Set(previous)
      next.add(tab)
      return next
    })
  }

  useLoad(options => {
    const tab = options?.tab
    if (isTabKey(tab)) {
      explicitTabRef.current = true
      const targetTab = isTabAllowed(tab, useTabBarStore.getState().chatEnabled, minimalWeapp)
        ? tab
        : DEFAULT_FALLBACK_TAB
      if (targetTab === 'user' && !ensureLogin(() => setActive(targetTab))) return
      markVisited(targetTab)
      setActive(targetTab)
      if (targetTab === 'article' && options?.tag) setInitialBlogTag(options.tag)
    }
  })

  useEffect(() => {
    markVisited(active)
  }, [active])

  useEffect(() => {
    setDrawerPhase('closed')
    if (!signedIn && useTabBarStore.getState().active === 'user') {
      setActive(
        !minimalWeapp && useTabBarStore.getState().chatEnabled ? 'chat' : DEFAULT_FALLBACK_TAB,
      )
    }
  }, [minimalWeapp, session, signedIn, setActive])

  const drawerClass =
    !minimalWeapp && chatEnabled && active === 'chat' && drawerPhase !== 'closed'
      ? `is-drawer-${drawerPhase}`
      : ''
  // The APK WebView shrinks above the keyboard: hide the tab bar so it never floats over the composer.
  const keyboardOpen = useChatKeyboard(state => state.height > 0)
  const keyboardClass =
    process.env.TARO_ENV === 'h5' && keyboardOpen && active === 'chat' ? 'is-keyboard' : ''

  if (!minimalWeapp && !configLoaded) {
    return (
      <ThemeView
        className="main-shell"
        style={{ '--chat-drawer-offset': `${drawerTravel}px` } as CSSProperties}
      />
    )
  }

  return (
    <ThemeView
      className="main-shell"
      style={{ '--chat-drawer-offset': `${drawerTravel}px` } as CSSProperties}
    >
      <View className="main-shell__content">
        {!minimalWeapp && chatEnabled ? (
          <ChatPanel
            key={`chat:${session}`}
            active={active === 'chat'}
            refreshVersion={refreshVersions.chat}
            onDrawerPhaseChange={setDrawerPhase}
          />
        ) : null}
        {!minimalWeapp && (visited.has('files') || active === 'files') ? (
          <FilesPanel
            key={`files:${session}`}
            active={active === 'files'}
            refreshVersion={refreshVersions.files}
          />
        ) : null}
        {visited.has('article') || active === 'article' ? (
          <BlogPanel
            active={active === 'article'}
            pageShowCount={pageShowCount}
            initialTag={initialBlogTag}
            refreshVersion={refreshVersions.article}
          />
        ) : null}
        {visited.has('user') || active === 'user' ? (
          <ProfilePanel
            key={`profile:${session}`}
            active={active === 'user'}
            refreshVersion={refreshVersions.user}
          />
        ) : null}
      </View>
      {(minimalWeapp || !chatEnabled || active !== 'chat' || process.env.TARO_ENV !== 'weapp') && (
        <DrawerMotionView className={`main-shell__navigation ${drawerClass} ${keyboardClass}`}>
          <TabBar />
        </DrawerMotionView>
      )}
    </ThemeView>
  )
}
