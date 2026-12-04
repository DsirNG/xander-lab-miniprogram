import { API_ORIGIN } from '@/api/http'
import { absoluteMediaUrl } from '@/pages/chat/imageMessage'
import { logImageFailure } from '@/utils/imageDiagnostics'
import { Skeleton, SkeletonBlock } from '@/components/Skeleton'
import { Image, ScrollView, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useCallback, useEffect, useRef, useState } from 'react'
import { authApi } from '@/api/auth'
import { LIBRARY_PAGE_SIZE, libraryApi, type LibraryImage } from '@/api/library'
import { NavBar } from '@/components/NavBar'
import { t, useLocale } from '@/i18n'
import { ensureLogin, useUserStore } from '@/store/user'

export function FilesPanel({
  active,
  refreshVersion,
}: {
  active: boolean
  refreshVersion: number
}) {
  useLocale()
  const username = useUserStore(state => state.user?.username)
  const signedIn = authApi.isLoggedIn()

  return (
    <View className={`main-panel main-panel--files ${active ? 'is-active' : ''}`} hidden={!active}>
      <NavBar title={t('ui.files')} />
      {signedIn ? (
        <LibraryList key={`${username}:${refreshVersion}`} active={active} />
      ) : (
        <View className="library-status">
          <Text>{t('ui.librarySignIn')}</Text>
          <View className="library-action" onClick={() => ensureLogin()}>
            {t('ui.signIn')}
          </View>
        </View>
      )}
    </View>
  )
}

function mergeUniqueImages(current: LibraryImage[], incoming: LibraryImage[]): LibraryImage[] {
  const seen = new Set(current.map(item => item.id))
  const next = [...current]
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id)
      next.push(item)
    }
  }
  return next
}

function LibraryList({ active }: { active: boolean }) {
  const [refreshing, setRefreshing] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [images, setImages] = useState<LibraryImage[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState(false)
  const [visited, setVisited] = useState(active)
  const pageRef = useRef(1)
  const requestIdRef = useRef(0)
  const loadingMoreRef = useRef(false)
  useEffect(() => {
    if (active) setVisited(true)
  }, [active])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    if (!visited) return
    let cancelled = false
    const requestId = ++requestIdRef.current
    pageRef.current = 1
    loadingMoreRef.current = false
    setLoadingMore(false)
    setLoadMoreError(false)
    void libraryApi
      .images(1, LIBRARY_PAGE_SIZE)
      .then(page => {
        if (cancelled || requestId !== requestIdRef.current) return
        setImages(
          page.records.map(image => ({ ...image, url: absoluteMediaUrl(image.url, API_ORIGIN) })),
        )
        setHasMore(page.hasMore)
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled && requestId === requestIdRef.current) setStatus('error')
      })
      .finally(() => {
        if (!cancelled && requestId === requestIdRef.current) setRefreshing(false)
      })
    return () => {
      cancelled = true
    }
  }, [visited, attempt])

  const loadMore = useCallback(() => {
    if (loadingMoreRef.current || !hasMore || status !== 'ready') return
    loadingMoreRef.current = true
    setLoadingMore(true)
    setLoadMoreError(false)
    const requestId = ++requestIdRef.current
    const nextPage = pageRef.current + 1
    void libraryApi
      .images(nextPage, LIBRARY_PAGE_SIZE)
      .then(page => {
        if (requestId !== requestIdRef.current) return
        const nextItems = page.records.map(image => ({
          ...image,
          url: absoluteMediaUrl(image.url, API_ORIGIN),
        }))
        setImages(current => mergeUniqueImages(current, nextItems))
        pageRef.current = nextPage
        setHasMore(page.hasMore)
      })
      .catch(() => {
        if (requestId === requestIdRef.current) setLoadMoreError(true)
      })
      .finally(() => {
        loadingMoreRef.current = false
        if (requestId === requestIdRef.current) setLoadingMore(false)
      })
  }, [hasMore, status])

  return (
    <ScrollView
      scrollY
      className="main-panel__scroll"
      lowerThreshold={120}
      onScrollToLower={loadMore}
      refresherEnabled={active}
      refresherTriggered={refreshing}
      refresherBackground="transparent"
      onRefresherRefresh={() => {
        if (refreshing) return
        setRefreshing(true)
        setAttempt(value => value + 1)
      }}
    >
      <View className="library-content">
        <View className="library-grid">
          {images.map(image => (
            <LibraryThumbnail
              key={`${image.id}:${image.url}`}
              image={image}
              onPreview={() =>
                Taro.previewImage({ current: image.url, urls: images.map(item => item.url) })
              }
            />
          ))}
        </View>

        {status === 'loading' && <Skeleton layout="images" count={9} />}
        {status === 'error' && (
          <View className="library-status">
            <Text>{t('ui.libraryLoadError')}</Text>
            <View
              className="library-action"
              onClick={() => {
                setStatus('loading')
                setAttempt(attempt + 1)
              }}
            >
              {t('ui.retry')}
            </View>
          </View>
        )}
        {status === 'ready' && images.length === 0 && (
          <View className="library-status">{t('ui.libraryNoImages')}</View>
        )}
        {loadingMore && <Skeleton layout="images" count={3} />}
        {status === 'ready' && loadMoreError && (
          <View className="library-status">
            <Text>{t('ui.libraryLoadError')}</Text>
            <View className="library-action" onClick={loadMore}>
              {t('ui.retry')}
            </View>
          </View>
        )}
        {status === 'ready' && hasMore && !loadingMore && !loadMoreError && (
          <View className="library-status">
            <View className="library-action" onClick={loadMore}>
              {t('ui.libraryLoadMore')}
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  )
}

function LibraryThumbnail({ image, onPreview }: { image: LibraryImage; onPreview: () => void }) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  return (
    <View
      className="library-thumbnail"
      onClick={
        state === 'ready'
          ? onPreview
          : state === 'error'
            ? () => {
                setState('loading')
                setAttempt(n => n + 1)
              }
            : undefined
      }
    >
      {state === 'loading' && <SkeletonBlock height="100%" />}
      {state === 'error' && (
        <View className="library-thumbnail-error">
          <Text>{t('ui.libraryLoadError')}</Text>
          <Text>{t('ui.retry')}</Text>
        </View>
      )}
      <Image
        key={attempt}
        className={`library-image ${state === 'ready' ? 'is-ready' : ''}`}
        mode="aspectFill"
        lazyLoad
        src={image.url}
        ariaLabel={image.originalName}
        onLoad={() => setState('ready')}
        onError={event => {
          logImageFailure(image.url, event.detail?.errMsg)
          setState('error')
        }}
      />
    </View>
  )
}
