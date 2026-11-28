import { ScrollView, View } from '@tarojs/components'
import { useEffect, useRef, useState } from 'react'
import { NavBar } from '@/components/NavBar'
import { t } from '@/i18n'
import { BlogFeed, BlogHeader } from '@/features/blog/BlogContent'
import { useBlogController } from '@/features/blog/useBlogController'
import { useTabBarStore } from '@/store/tabBar'
import '@/features/blog/BlogContent.scss'

type BlogPanelProps = {
  active: boolean
  pageShowCount: number
  initialTag?: string
  refreshVersion?: number
}

/** Blog business content hosted inside the persistent MainShell. */
export function BlogPanel({
  active,
  pageShowCount,
  initialTag = '',
  refreshVersion = 0,
}: BlogPanelProps) {
  const controller = useBlogController(active, initialTag, pageShowCount, refreshVersion)
  const { selectTag, refresh } = controller
  const [refreshing, setRefreshing] = useState(false)
  const pendingBlogTag = useTabBarStore(state => state.pendingBlogTag)
  const clearPendingBlogTag = useTabBarStore(state => state.setPendingBlogTag)
  const renderCountRef = useRef(0)
  renderCountRef.current += 1

  useEffect(() => {
    if (!active || !pendingBlogTag) return
    selectTag(pendingBlogTag)
    clearPendingBlogTag(null)
  }, [active, clearPendingBlogTag, pendingBlogTag, selectTag])

  const handleRefresh = async () => {
    if (refreshing) return
    setRefreshing(true)
    try {
      await refresh()
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <View
      className={`main-panel main-panel--article ${active ? 'is-active' : ''}`}
      hidden={!active}
    >
      <NavBar title={t('ui.blogs')} />
      <BlogHeader controller={controller} />
      <ScrollView
        scrollY
        enableBackToTop
        refresherEnabled
        refresherTriggered={refreshing}
        onRefresherRefresh={() => void handleRefresh()}
        className="main-panel__scroll"
        onScrollToLower={() => controller.loadMore()}
      >
        <BlogFeed controller={controller} />
      </ScrollView>
    </View>
  )
}
