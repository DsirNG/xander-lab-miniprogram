import { Button, Text, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import { NavBar } from '@/components/NavBar'
import { ThemeView } from '@/components/ThemeView'
import { t, useLocale } from '@/i18n'
import { ensureLogin, useUserStore } from '@/store/user'
import './index.scss'

export default function AccountDeletePage() {
  useLocale()
  const { user, refresh } = useUserStore()
  const [confirmed, setConfirmed] = useState(false)
  const isWeapp = process.env.TARO_ENV === 'weapp'

  useDidShow(() => {
    if (ensureLogin()) void refresh()
  })

  const accountIdentifier = user?.username || user?.email || user?.nickname || ''

  const copyAccountId = () => {
    if (!accountIdentifier) return
    void Taro.setClipboardData({
      data: accountIdentifier,
      success: () => {
        void Taro.showToast({ title: t('accountDelete.copied'), icon: 'success' })
      },
    })
  }

  const handleBlockedSubmit = () => {
    if (!confirmed) {
      void Taro.showToast({ title: t('accountDelete.checkRequired'), icon: 'none' })
      return
    }
    void Taro.showToast({ title: t('help.feedbackFallback'), icon: 'none' })
  }

  return (
    <ThemeView className="account-delete-page">
      <NavBar title={t('accountDelete.title')} showBack />
      <View className="account-delete-content">
        <View className="account-delete-card">
          <Text className="account-delete-card__title">{t('accountDelete.warningTitle')}</Text>
          <Text className="account-delete-rule">{t('accountDelete.rule1')}</Text>
          <Text className="account-delete-rule">{t('accountDelete.rule2')}</Text>
          <Text className="account-delete-rule">{t('accountDelete.rule3')}</Text>
          <Text className="account-delete-rule">{t('accountDelete.rule4')}</Text>
        </View>

        {accountIdentifier ? (
          <View className="account-delete-card">
            <Text className="account-delete-account-label">
              {t('accountDelete.currentAccount')}
            </Text>
            <Text className="account-delete-account-value">{accountIdentifier}</Text>
          </View>
        ) : null}

        <View className="account-delete-check" onClick={() => setConfirmed(value => !value)}>
          <View
            className={`account-delete-check__box ${confirmed ? 'account-delete-check__box--checked' : ''}`}
          >
            {confirmed ? '✓' : ''}
          </View>
          <Text className="account-delete-check__text">{t('accountDelete.confirmCheck')}</Text>
        </View>

        <View className="account-delete-actions">
          {accountIdentifier ? (
            <Button
              className="account-delete-btn account-delete-btn--secondary"
              onClick={copyAccountId}
            >
              {t('accountDelete.copyAccountId')}
            </Button>
          ) : null}

          {isWeapp && confirmed ? (
            <Button
              className="account-delete-btn account-delete-btn--danger"
              openType="feedback"
            >
              {t('accountDelete.submitFeedback')}
            </Button>
          ) : (
            <Button
              className={`account-delete-btn account-delete-btn--danger ${!confirmed ? 'account-delete-btn--disabled' : ''}`}
              onClick={handleBlockedSubmit}
            >
              {t('accountDelete.submitFeedback')}
            </Button>
          )}
        </View>

        <Text className="account-delete-hint">{t('accountDelete.feedbackHint')}</Text>
      </View>
    </ThemeView>
  )
}
