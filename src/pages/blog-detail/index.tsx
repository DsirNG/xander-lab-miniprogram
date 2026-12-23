import { ThemeView } from '@/components/ThemeView'
import { Skeleton } from '@/components/Skeleton'
import { t, useLocale } from '@/i18n'
import { Button, Image, Swiper, SwiperItem, Text, View } from '@tarojs/components'
import Taro, { useRouter, useShareAppMessage } from '@tarojs/taro'
import { useEffect, useMemo, useState } from 'react'
import { blogApi, type Article } from '@/api/blog'
import { Icon } from '@/components/Icon'
import { Markdown } from '@/components/Markdown'
import { NavBar } from '@/components/NavBar'
import {
  normalizeMediaUrl,
  resolveArticleMedia,
  splitMarkdownBlocks,
  stripImagesFromMarkdown,
} from '@/features/blog/postMedia'
import { useTabBarStore } from '@/store/tabBar'
import './index.scss'

export default function BlogDetail() {
  useLocale()
  const { params } = useRouter()
  const [article, setArticle] = useState<Article | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [slideIndex, setSlideIndex] = useState(0)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const id = params.id

  const handleTagClick = (tag: string) => {
    const pages = Taro.getCurrentPages()
    const opener = pages[pages.length - 2]
    if (opener?.route === 'pages/main/index') {
      useTabBarStore.getState().setPendingBlogTag(tag)
      Taro.navigateBack({
        fail: () => useTabBarStore.getState().setPendingBlogTag(null),
      })
      return
    }

    void Taro.reLaunch({
      url: `/pages/main/index?tab=article&tag=${encodeURIComponent(tag)}`,
    })
  }

  useEffect(() => {
    if (!id) {
      setError(t('ui.missingArticleId'))
      setLoading(false)
      return
    }
    let active = true
    setSlideIndex(0)
    setAvatarFailed(false)
    blogApi
      .getArticle(id)
      .then(data => {
        if (active) setArticle(data)
        blogApi.recordView(id).catch(() => undefined)
      })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : t('ui.unableToLoadArticle'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id])

  const media = useMemo(() => (article ? resolveArticleMedia(article) : null), [article])
  const authorAvatar = useMemo(
    () => normalizeMediaUrl(article?.authorAvatar),
    [article?.authorAvatar],
  )
  const isImageText = Boolean(media && media.kind === 'image_text' && media.images.length > 0)

  const detailBlocks = useMemo(() => {
    if (!article) return []
    if (isImageText && media) {
      const stripped = stripImagesFromMarkdown(article.content, media.images)
      return stripped ? splitMarkdownBlocks(stripped) : []
    }
    return splitMarkdownBlocks(article.content)
  }, [article, isImageText, media])

  const showArticleCover = useMemo(() => {
    if (!media || isImageText || !media.coverImage) return false
    const firstImageBlock = detailBlocks.find(block => block.type === 'image')
    return !(firstImageBlock && firstImageBlock.type === 'image' && firstImageBlock.url === media.coverImage)
  }, [detailBlocks, isImageText, media])

  const previewImages = (current: string) => {
    const urls = media?.images.length ? media.images : [current]
    void Taro.previewImage({ current, urls })
  }

  useShareAppMessage(() => ({
    title: article?.title || t('ui.dinqoraiBlog'),
    path: `/pages/blog-detail/index?id=${id}`,
    ...(media?.coverImage ? { imageUrl: media.coverImage } : {}),
  }))

  return (
    <ThemeView className="detail-page">
      <NavBar title={isImageText ? t('ui.imageTextDetails') : t('ui.articleDetails')} showBack />
      {loading ? <Skeleton layout="articleDetail" /> : null}
      {error ? <Text className="data-state error">{error}</Text> : null}
      {article ? (
        <>
          {isImageText && media ? (
            <View className="detail-gallery">
              <Swiper
                className="detail-gallery__swiper"
                circular={media.images.length > 1}
                current={slideIndex}
                onChange={event => setSlideIndex(event.detail.current)}
              >
                {media.images.map((url, index) => (
                  <SwiperItem key={`${url}:${index}`} className="detail-gallery__slide">
                    <Image
                      className="detail-gallery__image"
                      src={url}
                      mode="aspectFill"
                      onClick={() => previewImages(url)}
                    />
                  </SwiperItem>
                ))}
              </Swiper>
              {media.images.length > 1 ? (
                <View className="detail-gallery__counter">
                  <Text>
                    {slideIndex + 1} / {media.images.length}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {showArticleCover && media?.coverImage ? (
            <Image
              className="detail-cover"
              src={media.coverImage}
              mode="widthFix"
              onClick={() => previewImages(media.coverImage!)}
            />
          ) : null}

          <Text className="detail-title">{article.title}</Text>
          <View className="detail-meta">
            <View className="avatar-mini">
              {authorAvatar && !avatarFailed ? (
                <Image
                  className="avatar-mini__img"
                  src={authorAvatar}
                  mode="aspectFill"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <Text>{(article.author || 'D').trim().charAt(0).toUpperCase()}</Text>
              )}
            </View>
            <Text>{article.author}</Text>
            <Text>· {article.date}</Text>
            <Text>
              {t('ui.views')}
              {article.readTime}
            </Text>
            <View className="views">
              <Icon name="eye" />
              <Text>{article.views.toLocaleString()}</Text>
            </View>
          </View>
          <View className="detail-badges">
            {isImageText ? <Text className="detail-kind-badge">{t('ui.imageText')}</Text> : null}
            {article.categoryName ? (
              <Text className="detail-category">{article.categoryName}</Text>
            ) : null}
          </View>
          {article.tips ? <View className="tips-box">{article.tips}</View> : null}
          {article.summary ? <Text className="lead">{article.summary}</Text> : null}
          {article.tags.length > 0 ? (
            <View className="tags detail-tags">
              {article.tags.map(tag => (
                <Text className="tag" key={tag} onClick={() => handleTagClick(tag)}>
                  {tag}
                </Text>
              ))}
            </View>
          ) : null}
          {detailBlocks.length > 0 ? (
            <View className="markdown-body">
              {detailBlocks.map((block, index) =>
                block.type === 'image' ? (
                  <View className="detail-inline-image-wrap" key={`${block.url}:${index}`}>
                    <Image
                      className="detail-inline-image"
                      src={block.url}
                      mode="widthFix"
                      lazyLoad
                      onClick={() => previewImages(block.url)}
                    />
                    {block.alt ? <Text className="detail-inline-caption">{block.alt}</Text> : null}
                  </View>
                ) : (
                  <Markdown key={`md:${index}`} content={block.content} />
                ),
              )}
            </View>
          ) : null}
          <View className="detail-share-row">
            <Button className="share-trigger" openType="share">
              {t('ui.share')}
            </Button>
          </View>
        </>
      ) : null}
    </ThemeView>
  )
}
