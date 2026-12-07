import { Button, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { NavBar } from '@/components/NavBar'
import { ThemeView } from '@/components/ThemeView'
import { t, useLocale } from '@/i18n'
import './index.scss'

const FAQ_ITEMS = [
  { titleKey: 'help.q1Title', bodyKey: 'help.q1Body' },
  { titleKey: 'help.q2Title', bodyKey: 'help.q2Body' },
  { titleKey: 'help.q3Title', bodyKey: 'help.q3Body' },
  { titleKey: 'help.q4Title', bodyKey: 'help.q4Body' },
] as const

export default function HelpPage() {
  useLocale()
  const isWeapp = process.env.TARO_ENV === 'weapp'

  return (
    <ThemeView className="help-page">
      <NavBar title={t('help.title')} showBack />
      <View className="help-content">
        <Text className="help-subtitle">{t('help.subtitle')}</Text>
        <View className="help-list">
          {FAQ_ITEMS.map(item => (
            <View key={item.titleKey} className="help-card">
              <Text className="help-card__title">{t(item.titleKey)}</Text>
              <Text className="help-card__body">{t(item.bodyKey)}</Text>
            </View>
          ))}
        </View>
        <View className="help-actions">
          {isWeapp ? (
            <Button className="help-feedback-btn" openType="feedback">
              {t('help.feedbackBtn')}
            </Button>
          ) : (
            <Button
              className="help-feedback-btn"
              onClick={() =>
                void Taro.showToast({ title: t('help.feedbackFallback'), icon: 'none' })
              }
            >
              {t('help.feedbackBtn')}
            </Button>
          )}
        </View>
      </View>
    </ThemeView>
  )
}
