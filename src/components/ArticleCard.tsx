import { t, useLocale } from '@/i18n'
import { Image, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useMemo, useState } from 'react'
import type { Article } from '@/api/blog'
import { normalizeMediaUrl, resolveArticleMedia } from '@/features/blog/postMedia'
import { Icon } from './Icon'

type ArticleCardProps = {
  article: Article
  featured?: boolean
}

export function ArticleCard({ article, featured = false }: ArticleCardProps) {
  useLocale()
  const [avatarFailed, setAvatarFailed] = useState(false)
  const media = useMemo(() => resolveArticleMedia(article), [article])
  const authorAvatar = useMemo(
    () => normalizeMediaUrl(article.authorAvatar),
    [article.authorAvatar],
  )
  const isImageText = media.kind === 'image_text' && media.images.length > 0
  const previewImages = isImageText ? media.images.slice(0, 3) : []
  const extraCount = isImageText ? Math.max(0, media.images.length - 3) : 0
  const excerpt = (isImageText ? article.caption || article.summary : article.summary) || ''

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
            {excerpt ? <Text className="article-excerpt">{excerpt}</Text> : null}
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
              {excerpt ? <Text className="article-excerpt">{excerpt}</Text> : null}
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
            {excerpt ? <Text className="article-excerpt">{excerpt}</Text> : null}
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
              {authorAvatar && !avatarFailed ? (
                <Image
                  className="avatar-mini__img"
                  src={authorAvatar}
                  mode="aspectFill"
                  lazyLoad
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <Text>{(article.author || 'D').trim().charAt(0).toUpperCase()}</Text>
              )}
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
