import { Skeleton } from '@/components/Skeleton'
import { t, useLocale } from '@/i18n'
import { Input, ScrollView, Text, View } from '@tarojs/components'
import { ArticleCard } from '@/components/ArticleCard'
import { Icon } from '@/components/Icon'
import type { BlogController } from './useBlogController'

export function BlogHeader({ controller }: { controller: BlogController }) {
  useLocale()
  const {
    taxonomyLoading,
    categories,
    popularTags,
    category,
    tag,
    searchInput,
    search,
    setSearchInput,
    submitSearch,
    selectAll,
    selectCategory,
    selectTag,
    clearFilters,
  } = controller

  return (
    <View className="blog-sticky-header">
      <View className="inline-search blog-search">
        <Icon name="search" />
        <Input
          className="inline-search-input"
          placeholder={t('ui.searchArticlesTagsOrKeywords')}
          placeholderClass="search-placeholder"
          value={searchInput}
          onInput={e => setSearchInput(e.detail.value)}
          onConfirm={e => submitSearch(e.detail.value)}
          confirmType="search"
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

      {taxonomyLoading && categories.length === 0 && popularTags.length === 0 ? (
        <Skeleton layout="articleFilters" />
      ) : (
        <ScrollView scrollX showScrollbar={false} className="chips blog-chips">
          <View className="blog-chips-track">
            <Text
              className={`chip blog-chip ${category === '' && tag === '' ? 'active' : ''}`}
              onClick={selectAll}
            >
              {t('ui.all')}
            </Text>
            {categories.map(item => {
              const value = item.code || item.name
              return (
                <Text
                  className={`chip blog-chip ${category === value && !tag ? 'active' : ''}`}
                  key={item.id ?? item.name}
                  onClick={() => selectCategory(value)}
                >
                  {item.name}
                </Text>
              )
            })}
            {categories.length > 0 && popularTags.length > 0 ? (
              <View className="blog-chips-divider" />
            ) : null}
            {popularTags.map(item => (
              <Text
                className={`chip blog-chip blog-chip--tag ${tag === item.name ? 'active' : ''}`}
                key={item.name}
                onClick={() => selectTag(item.name)}
              >
                #{item.name}
              </Text>
            ))}
          </View>
        </ScrollView>
      )}

      {search ? (
        <View className="filter-bar blog-filter-bar">
          <Text className="filter-summary">{t('preferences.keywordFilter', { value: search })}</Text>
          <Text className="filter-clear" onClick={clearFilters}>
            {t('ui.clearFilters')}
          </Text>
        </View>
      ) : null}
    </View>
  )
}

export function BlogFeed({ controller }: { controller: BlogController }) {
  useLocale()
  const { articles, category, tag, search, total, loading, loadedOnce, clearFilters } = controller
  const hasFilter = Boolean(search || category || tag)

  return (
    <View className="blog-feed">
      {(loading || !loadedOnce) && articles.length === 0 ? <Skeleton layout="articles" /> : null}
      {loadedOnce && !loading && articles.length === 0 ? (
        <View className="empty-state">
          <Text className="empty-title">{t('ui.noMatchingArticles')}</Text>
          <Text className="empty-desc">{t('ui.tryAnotherKeywordOrClearYourFilters')}</Text>
          {hasFilter ? (
            <View className="empty-btn" onClick={clearFilters}>
              {t('ui.viewAllArticles')}
            </View>
          ) : null}
        </View>
      ) : null}
      {articles.map(article => (
        <ArticleCard key={article.id} article={article} />
      ))}
      {loading && articles.length > 0 ? <Skeleton layout="articles" count={1} /> : null}
      {loadedOnce && !loading && articles.length > 0 && articles.length >= total ? (
        <Text className="data-state">{t('ui.allArticlesShown')}</Text>
      ) : null}
    </View>
  )
}

export function BlogContent({ controller }: { controller: BlogController }) {
  return (
    <View className="page blog-page">
      <BlogHeader controller={controller} />
      <BlogFeed controller={controller} />
    </View>
  )
}
