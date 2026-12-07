import { showThemedActionSheet } from '@/utils/actionSheet'
import { ThemeView } from '@/components/ThemeView'
import { Skeleton } from '@/components/Skeleton'
import { t, useLocale } from '@/i18n'
import { Input, ScrollView, Text, View } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { useCallback, useState } from 'react'
import { blogApi, type Article } from '@/api/blog'
import { Icon } from '@/components/Icon'
import { NavBar } from '@/components/NavBar'
import { BLOG_STATUS_TEXT } from '@/utils/format'
import './index.scss'

const STATUS_OPTIONS: Array<{ label: string; value: number | undefined }> = [
  {
    get label() {
      return t('ui.all')
    },
    value: undefined,
  },
  {
    get label() {
      return t('ui.draft')
    },
    value: 0,
  },
  {
    get label() {
      return t('ui.published')
    },
    value: 1,
  },
  {
    get label() {
      return t('ui.trash')
    },
    value: -1,
  },
]

const DEMO_MY_ARTICLES: Article[] = [
  {
    id: 101,
    title: '小程序移动端编辑器架构实践：固定画布与底部属性抽屉',
    summary: '总结微信小程序与 H5 双端一致的画布手势解耦、触控热区放大与克制黑白灰设计体系落地经验。',
    content: '',
    author: 'Xander',
    category: 'frontend',
    categoryName: '前端架构',
    userId: 1,
    readTime: '6 min',
    tips: '',
    tags: ['Taro', '小程序'],
    views: 1284,
    date: '2026-11-26',
    status: 1,
  },
  {
    id: 102,
    title: '博客内容编排与状态流转设计（草稿）',
    summary: '梳理 SSE 断线重连、工具执行进度渲染以及多端同步回放的核心约束。',
    content: '',
    author: 'Xander',
    category: 'ai',
    categoryName: '工程实践',
    userId: 1,
    readTime: '5 min',
    tips: '',
    tags: ['Agent', 'SSE'],
    views: 0,
    date: '2026-11-28',
    status: 0,
  },
  {
    id: 103,
    title: 'Spring Boot 3 + MyBatis-Plus 多租户数据隔离复盘',
    summary: '记录私有资源按当前用户严格隔离的鉴权边界与回归测试清单。',
    content: '',
    author: 'Xander',
    category: 'backend',
    categoryName: '后端开发',
    userId: 1,
    readTime: '8 min',
    tips: '',
    tags: ['Java', '安全'],
    views: 642,
    date: '2026-11-20',
    status: 1,
  },
  {
    id: 104,
    title: '旧版 Markdown 渲染方案迁移记录',
    summary: '已归档至回收站的旧版笔记草稿。',
    content: '',
    author: 'Xander',
    category: 'notes',
    categoryName: '随笔',
    userId: 1,
    readTime: '3 min',
    tips: '',
    tags: [],
    views: 38,
    date: '2026-10-12',
    status: -1,
  },
]

function showToast(title: string) {
  Taro.showToast({ title, icon: 'none' })
}

function getStatusTone(status?: number): 'published' | 'draft' | 'trash' {
  if (status === 0) return 'draft'
  if (status === -1) return 'trash'
  return 'published'
}

export default function BlogManage() {
  useLocale()
  const router = useRouter()
  const isH5Demo = process.env.TARO_ENV === 'h5' && router.params.demo === '1'
  const [status, setStatus] = useState<number | undefined>(undefined)
  const [articles, setArticles] = useState<Article[]>(isH5Demo ? DEMO_MY_ARTICLES : [])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(isH5Demo ? DEMO_MY_ARTICLES.length : 0)
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [loadedOnce, setLoadedOnce] = useState(isH5Demo)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)

  const filterDemo = useCallback(
    (nextStatus: number | undefined, nextSearch: string) => {
      const q = nextSearch.trim().toLowerCase()
      const filtered = DEMO_MY_ARTICLES.filter(item => {
        if (nextStatus !== undefined && item.status !== nextStatus) return false
        if (q && !`${item.title} ${item.summary || ''}`.toLowerCase().includes(q)) return false
        return true
      })
      setArticles(filtered)
      setTotal(filtered.length)
      setLoadedOnce(true)
    },
    [],
  )

  const load = useCallback(
    async (
      targetPage: number,
      append: boolean,
      override?: { status?: number | undefined; search?: string },
    ) => {
      const nextStatus = override && 'status' in override ? override.status : status
      const nextSearch = override && 'search' in override ? (override.search ?? '') : search
      if (isH5Demo) {
        filterDemo(nextStatus, nextSearch)
        return
      }
      setLoading(true)
      try {
        const result = await blogApi.getMyArticles({
          status: nextStatus,
          search: nextSearch || undefined,
          page: targetPage,
          size: 10,
        })
        setArticles(prev => (append ? [...prev, ...result.records] : result.records))
        setTotal(result.total)
        setPage(targetPage)
      } catch (e) {
        showToast(e instanceof Error ? e.message : t('ui.unableToLoadArticles'))
      } finally {
        setLoading(false)
        setLoadedOnce(true)
      }
    },
    [filterDemo, isH5Demo, search, status],
  )

  useDidShow(() => {
    void load(1, false)
  })

  const handleRefresh = async () => {
    if (refreshing) return
    setRefreshing(true)
    try {
      await load(1, false)
    } finally {
      setRefreshing(false)
    }
  }

  const handleLoadMore = () => {
    if (!loading && articles.length < total) void load(page + 1, true)
  }

  const switchStatus = (value: number | undefined) => {
    setStatus(value)
    if (!isH5Demo) {
      setArticles([])
      setLoadedOnce(false)
    }
    setPage(1)
    void load(1, false, { status: value, search })
  }

  const changeStatus = async (article: Article, target: number) => {
    if (isH5Demo) {
      showToast(
        target === 1
          ? t('ui.published')
          : target === 0
            ? t('ui.movedToDrafts')
            : t('ui.movedToTrash'),
      )
      return
    }
    if (busyId !== null) return
    setBusyId(article.id)
    try {
      await blogApi.updateArticleStatus(article.id, target)
      showToast(
        target === 1
          ? t('ui.published')
          : target === 0
            ? t('ui.movedToDrafts')
            : t('ui.movedToTrash'),
      )
      void load(1, false)
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('ui.operationFailed'))
    } finally {
      setBusyId(null)
    }
  }

  const removeArticle = async (article: Article, permanent: boolean) => {
    if (busyId !== null) return
    const confirmed = await Taro.showModal({
      title: permanent ? t('ui.deletePermanently') : t('ui.deleteArticle'),
      content: permanent
        ? t('ui.permanentlyDeleteThisArticleThisCannotBe')
        : t('ui.moveThisArticleToTrashYouCan'),
      confirmColor: '#d14343',
    })
    if (!confirmed.confirm) return
    if (isH5Demo) {
      showToast(permanent ? t('ui.permanentlyDeleted') : t('ui.movedToTrash'))
      return
    }
    setBusyId(article.id)
    try {
      if (permanent) {
        await blogApi.permanentlyDeleteArticle(article.id)
        showToast(t('ui.permanentlyDeleted'))
      } else {
        await blogApi.deleteArticle(article.id)
        showToast(t('ui.movedToTrash'))
      }
      void load(1, false)
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('ui.operationFailed'))
    } finally {
      setBusyId(null)
    }
  }

  const gotoDetail = (article: Article) => {
    if (article.status === 1) {
      Taro.navigateTo({ url: `/pages/blog-detail/index?id=${article.id}` })
    } else {
      Taro.navigateTo({ url: `/pages/publish/index?id=${article.id}` })
    }
  }

  const showArticleActions = async (event: { stopPropagation: () => void }, article: Article) => {
    event.stopPropagation()
    const actions: Array<{ label: string; run: () => unknown | Promise<unknown> }> = [
      {
        label: t('ui.edit'),
        run: () => Taro.navigateTo({ url: `/pages/publish/index?id=${article.id}` }),
      },
    ]
    if (article.status === 1) {
      actions.push(
        {
          label: t('ui.viewArticle'),
          run: () => Taro.navigateTo({ url: `/pages/blog-detail/index?id=${article.id}` }),
        },
        { label: t('ui.moveToDrafts'), run: () => changeStatus(article, 0) },
      )
    } else if (article.status === 0) {
      actions.push({ label: t('ui.publish'), run: () => changeStatus(article, 1) })
    } else {
      actions.push(
        { label: t('ui.restoreAsDraft'), run: () => changeStatus(article, 0) },
        { label: t('ui.deletePermanently'), run: () => removeArticle(article, true) },
      )
    }
    if (article.status !== -1) {
      actions.push({ label: t('ui.moveToTrash'), run: () => removeArticle(article, false) })
    }
    try {
      const result = await showThemedActionSheet({ itemList: actions.map(item => item.label) })
      await actions[result.tapIndex]?.run()
    } catch {
      // 用户关闭操作菜单时不需要反馈。
    }
  }

  const submitSearch = (value: string) => {
    const nextSearch = value.trim()
    setSearch(nextSearch)
    if (!isH5Demo) {
      setArticles([])
      setLoadedOnce(false)
    }
    void load(1, false, { status, search: nextSearch })
  }

  return (
    <ThemeView className="manage-page">
      <NavBar title={t('ui.myArticles')} showBack />

      <View className="manage-header">
        <View className="manage-search-row">
          <View className="inline-search manage-search">
            <Icon name="search" />
            <Input
              className="inline-search-input manage-search-input"
              placeholder={t('ui.searchMyArticles')}
              value={searchInput}
              confirmType="search"
              onInput={event => setSearchInput(event.detail.value)}
              onConfirm={event => submitSearch(event.detail.value)}
            />
            {searchInput ? (
              <Text
                className="search-clear"
                onClick={() => {
                  setSearchInput('')
                  submitSearch('')
                }}
              >
                {t('ui.clear')}
              </Text>
            ) : null}
          </View>
          {/* 暂不启用小程序新增/发布文章入口
          <View
            className="manage-write-btn"
            hoverClass="manage-write-btn--pressed"
            onClick={() => Taro.navigateTo({ url: '/pages/publish/index' })}
          >
            <Icon name="edit" className="manage-write-icon" />
            <Text className="manage-write-text">{t('ui.writeArticle')}</Text>
          </View>
          */}
        </View>

        <View className="manage-tabs">
          {STATUS_OPTIONS.map(option => {
            const active = status === option.value
            return (
              <View
                key={option.label}
                className={`manage-tab${active ? ' manage-tab--active' : ''}`}
                onClick={() => switchStatus(option.value)}
              >
                <Text className="manage-tab-text">{option.label}</Text>
                {active ? <View className="manage-tab-indicator" /> : null}
              </View>
            )
          })}
        </View>
      </View>

      <ScrollView
        scrollY
        enableBackToTop
        refresherEnabled
        refresherTriggered={refreshing}
        onRefresherRefresh={() => void handleRefresh()}
        onScrollToLower={handleLoadMore}
        className="manage-scroll"
      >
        <View className="manage-list">
          {(loading || !loadedOnce) && articles.length === 0 ? (
            <Skeleton layout="blogManage" />
          ) : null}

          {loadedOnce && !loading && articles.length === 0 ? (
            <View className="empty-state">
              <Text className="empty-title">{t('ui.noArticlesYet')}</Text>
              {/* 暂不启用小程序新增/发布文章入口
              <Text className="empty-desc">{t('ui.writeYourFirstArticle')}</Text>
              <View
                className="empty-btn"
                onClick={() => Taro.navigateTo({ url: '/pages/publish/index' })}
              >
                {t('ui.startWriting')}
              </View>
              */}
            </View>
          ) : null}

          {articles.map(article => {
            const tone = getStatusTone(article.status)
            return (
              <View
                className="manage-item"
                key={article.id}
                hoverClass="manage-item--pressed"
                onClick={() => gotoDetail(article)}
              >
                <View className="manage-item-head">
                  <Text className="manage-item-title">{article.title || t('ui.untitled')}</Text>
                  <View
                    className={`manage-more${busyId === article.id ? ' is-busy' : ''}`}
                    aria-label={t('ui.articleActions')}
                    onClick={event => showArticleActions(event, article)}
                  >
                    <Icon name="more" />
                  </View>
                </View>

                {article.summary ? (
                  <Text className="manage-item-summary">{article.summary}</Text>
                ) : null}

                <View className="manage-item-meta">
                  <View className={`manage-status manage-status--${tone}`}>
                    <Text className="manage-status-text">
                      {BLOG_STATUS_TEXT[article.status ?? 1] || t('ui.unknown')}
                    </Text>
                  </View>
                  {article.categoryName ? (
                    <Text className="manage-meta-text">{article.categoryName}</Text>
                  ) : null}
                  <Text className="manage-meta-text">{article.date}</Text>
                  {article.views != null && article.status === 1 ? (
                    <Text className="manage-meta-text">
                      {article.views} {t('ui.viewsLabel')}
                    </Text>
                  ) : null}
                </View>
              </View>
            )
          })}

          {loading && articles.length > 0 ? <Skeleton layout="blogManage" count={1} /> : null}
          {loadedOnce && !loading && articles.length > 0 && articles.length >= total ? (
            <Text className="data-state">{t('ui.allArticlesShown')}</Text>
          ) : null}
        </View>
      </ScrollView>
    </ThemeView>
  )
}
