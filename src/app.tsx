import { promptLogin } from '@/utils/loginPrompt'
import { setupAppUpdateManager } from '@/utils/appUpdate'
import './app.scss'
import './components/Skeleton.scss'
import Taro from '@tarojs/taro'
import { useEffect, type ReactNode } from 'react'
import { useUserStore } from '@/store/user'

export default function App({ children }: { children: ReactNode }) {
  const refreshUser = useUserStore(state => state.refresh)
  const setUser = useUserStore(state => state.setUser)

  useEffect(() => {
    setupAppUpdateManager()
    refreshUser().catch(() => undefined)
  }, [refreshUser])

  Taro.useDidShow?.(() => {
    setupAppUpdateManager()
  })

  useEffect(() => {
    const handleLogout = () => {
      setUser(null)
      void promptLogin()
    }
    Taro.eventCenter.on('auth:logout', handleLogout)
    return () => {
      Taro.eventCenter.off('auth:logout', handleLogout)
    }
  }, [setUser])

  return children
}
