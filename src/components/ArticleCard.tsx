import { t, useLocale } from '@/i18n'
import { Image, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useMemo } from 'react'
import type { Article } from '@/api/blog'
import { resolveArticleMedia } from '@/features/blog/postMedia'
import { Icon } from './Icon'

type ArticleCardProps = {
  article: Article
  featured?: boolean
}

export function ArticleCard({ article, featured = false }: ArticleCardProps) {
  useLocale()
  const media = useMemo(() => resolveArticleMedia(article), [article])
  const isImageText = media.kind === 'image_text' && media.images.length > 0
  const previewImages = isImageText ? media.images.slice(0, 3) : []
  const extraCount = isImageText ? Math.max(0, media.images.length - 3) : 0

  return (
    <View
      className={`article-card ${featured ? 'featured' : ''} ${isImageText ? 'article-card--image-text' : ''}`}
      onClick={() => Taro.navigateTo({ url: `/pages/blog-detail/index?id=${article.id}` })}
    >
      <View className="article-info">
        {featured || isImageText ? (
          <View className="article-badges">
            {featured ? <Text className="featured-label">{t('ui.featured')}</Text> : null}
            {isImageText ? (
              <Text className="article-kind-badge">
                {t('ui.imageText')}
                {media.images.length > 1 ? ` · ${media.images.length}` : ''}
              </Text>
            ) : null}
          </View>
        ) : null}

        {isImageText ? (
          <>
            <Text className="article-title">{article.title}</Text>
            {article.summary ? <Text className="article-excerpt">{article.summary}</Text> : null}
            <View
              className={`article-gallery article-gallery--count-${Math.min(previewImages.length, 3)}`}
            >
              {previewImages.map((url, index) => (
                <View className="article-gallery__item" key={`${url}:${index}`}>
                  <Image
                    className="article-gallery__img"
                    src={url}
                    mode="aspectFill"
                    lazyLoad
                  />
                  {index === 2 && extraCount > 0 ? (
                    <View className="article-gallery__more">
                      <Text>+{extraCount}</Text>
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          </>
        ) : media.coverImage ? (
          <View className="article-row">
            <View className="article-row__body">
              <Text className="article-title">{article.title}</Text>
              {article.summary ? <Text className="article-excerpt">{article.summary}</Text> : null}
            </View>
            <Image
              className="article-cover-thumb"
              src={media.coverImage}
              mode="aspectFill"
              lazyLoad
            />
          </View>
        ) : (
          <>
            <Text className="article-title">{article.title}</Text>
            {article.summary ? <Text className="article-excerpt">{article.summary}</Text> : null}
          </>
        )}

        {article.tags.length > 0 ? (
          <View className="tags">
            {article.tags.slice(0, 3).map(tag => (
              <Text className="tag" key={tag}>
                {tag}
              </Text>
            ))}
          </View>
        ) : null}
        <View className="meta">
          <View className="author">
            <View className="avatar-mini">
              {(article.author || 'D').trim().charAt(0).toUpperCase()}
            </View>
            <Text>{article.author}</Text>
          </View>
          <View className="views">
            <Icon name="eye" />
            <Text>{article.views.toLocaleString()}</Text>
          </View>
          <Text>{article.date.slice(5)}</Text>
        </View>
      </View>
    </View>
  )
}
