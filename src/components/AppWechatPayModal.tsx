import { Image, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { getLocale } from '@/i18n'
import { checkHandoffDelivered } from '@/utils/virtualPayment'
import './AppWechatPayModal.scss'

export type AppWechatPaySession = {
  title: string
  qrCode: string
  ticket: string
  expiresAt: number
}

interface AppWechatPayModalProps {
  session: AppWechatPaySession | null
  onClose: () => void
  onDelivered: () => void
}

function formatRemaining(ms: number, isEn: boolean): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  const padded = String(seconds).padStart(2, '0')
  return isEn ? `Valid for ${minutes}:${padded}` : `支付码有效时间 ${minutes}:${padded}`
}

export function AppWechatPayModal({ session, onClose, onDelivered }: AppWechatPayModalProps) {
  const isEn = getLocale() === 'en'
  const [remainingMs, setRemainingMs] = useState(0)
  const [expired, setExpired] = useState(false)
  const checkingRef = useRef(false)
  const deliveredRef = useRef(false)

  useEffect(() => {
    if (!session) return
    deliveredRef.current = false
    checkingRef.current = false
    const updateTimer = () => {
      const left = session.expiresAt - Date.now()
      setRemainingMs(Math.max(0, left))
      if (left <= 0) setExpired(true)
      else setExpired(false)
    }
    updateTimer()
    const timer = setInterval(updateTimer, 1000)

    const poll = async () => {
      if (deliveredRef.current || checkingRef.current || session.expiresAt <= Date.now()) return
      checkingRef.current = true
      try {
        const status = await checkHandoffDelivered(session.ticket)
        if (status === 'delivered' && !deliveredRef.current) {
          deliveredRef.current = true
          onDelivered()
        } else if (status === 'expired') {
          setExpired(true)
        }
      } finally {
        checkingRef.current = false
      }
    }

    const poller = setInterval(() => void poll(), 2500)
    const onVisible = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void poll()
      }
    }
    const onFocus = () => void poll()

    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible)
    if (typeof window !== 'undefined') window.addEventListener('focus', onFocus)

    return () => {
      clearInterval(timer)
      clearInterval(poller)
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible)
      if (typeof window !== 'undefined') window.removeEventListener('focus', onFocus)
    }
  }, [session, onDelivered])

  if (!session) return null

  const handleOpenWechat = () => {
    if (typeof window !== 'undefined') {
      window.location.href = 'weixin://'
    }
  }

  const handleSaveQr = () => {
    try {
      if (typeof document !== 'undefined' && session.qrCode) {
        const link = document.createElement('a')
        link.href = session.qrCode
        link.download = `dinqor-pay-${Date.now()}.png`
        document.body.appendChild(link)
        link.click()
        link.remove()
      }
      void Taro.showToast({
        title: isEn ? 'QR saved. Open WeChat Scan → Album' : '已触发保存，可在微信「扫一扫→相册」识别',
        icon: 'none',
        duration: 2800,
      })
    } catch {
      void Taro.showToast({
        title: isEn ? 'Take a screenshot and scan in WeChat' : '请直接截屏后在微信「扫一扫→相册」识别',
        icon: 'none',
      })
    }
  }

  return (
    <View className="app-pay-modal" catchMove>
      <View className="app-pay-modal__backdrop" onClick={onClose} />
      <View className="app-pay-modal__card">
        <View className="app-pay-modal__header">
          <Text className="app-pay-modal__title">{isEn ? 'WeChat Pay' : '微信扫码支付'}</Text>
          <View className="app-pay-modal__close" onClick={onClose}>
            <Text>×</Text>
          </View>
        </View>
        <Text className="app-pay-modal__summary">{session.title}</Text>
        <View className="app-pay-modal__qr-frame">
          <Image className="app-pay-modal__qr" src={session.qrCode} mode="aspectFit" />
        </View>
        <Text className={`app-pay-modal__timer ${expired ? 'is-expired' : ''}`}>
          {expired
            ? isEn
              ? 'QR code expired. Please close and retry.'
              : '支付码已过期，请关闭后重新发起'
            : formatRemaining(remainingMs, isEn)}
        </Text>
        <Text className="app-pay-modal__hint">
          {isEn
            ? 'Save or screenshot the code, open WeChat, and scan from Album. Membership syncs automatically after payment.'
            : '截屏或保存二维码后打开微信，使用「扫一扫 → 相册」即可付款；付款后切回 App 自动生效。'}
        </Text>
        <View className="app-pay-modal__actions">
          <Button variant="primary" block disabled={expired} onClick={handleOpenWechat}>
            {isEn ? 'Open WeChat' : '打开微信'}
          </Button>
          <Button variant="secondary" block disabled={expired} onClick={handleSaveQr}>
            {isEn ? 'Save QR Code' : '保存二维码'}
          </Button>
        </View>
      </View>
    </View>
  )
}
