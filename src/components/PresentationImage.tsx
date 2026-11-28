import './PresentationImage.scss'
import { Image, Text, View } from '@tarojs/components'
import { useEffect, useState } from 'react'
import { loadChatImage } from '@/utils/chatImageCache'
import { getSessionVersion } from '@/utils/privateCache'
import { t, useLocale } from '@/i18n'
export function PresentationImage({ src, onClick }: { src: string; onClick?: () => void }) {
  useLocale()
  const [image, setImage] = useState<{ key: string; src: string } | null>(null),
    [failed, setFailed] = useState(''),
    [loaded, setLoaded] = useState('')
  useEffect(() => {
    let alive = true
    const session = getSessionVersion()
    setFailed('')
    loadChatImage(src)
      .then(value => {
        if (alive && session === getSessionVersion()) setImage({ key: src, src: value.src })
      })
      .catch(() => {
        if (alive && session === getSessionVersion()) setFailed(src)
      })
    return () => {
      alive = false
    }
  }, [src])
  const ready = image?.key === src && loaded === src
  return (
    <View className="ppt-image" onClick={ready ? onClick : undefined}>
      {!ready ? (
        <View className="ppt-image-placeholder">
          <Text>{t(failed === src ? 'ppt.previewFailed' : 'ppt.loading')}</Text>
        </View>
      ) : null}
      {image?.key === src ? (
        <Image
          src={image.src}
          mode="aspectFit"
          className="ppt-image-content"
          style={{ opacity: ready ? 1 : 0 }}
          onLoad={() => setLoaded(src)}
          onError={() => setFailed(src)}
        />
      ) : null}
    </View>
  )
}
