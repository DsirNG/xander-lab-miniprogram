import { useRef, useState } from 'react'
import { Text, View } from '@tarojs/components'
import Taro, { useLoad, useUnload } from '@tarojs/taro'
import { ThemeView } from '@/components/ThemeView'
import { NavBar } from '@/components/NavBar'
import { Button } from '@/components/ui/Button'
import { SkeletonBlock } from '@/components/Skeleton'
import { authApi } from '@/api/auth'
import { paymentHandoffApi, type PaymentHandoff } from '@/api/paymentHandoff'
import { virtualPayApi, type VirtualPayProduct } from '@/api/virtualPay'
import { useUserStore } from '@/store/user'
import { openLogin } from '@/utils/loginPrompt'
import { ensureRuntime } from '@/utils/virtualPayment'
import { completeHandoffPayment } from '@/features/payment/handoffCheckout'
import { t, useLocale } from '@/i18n'
import './index.scss'

/** The QR contains only an expiring intent. The server checks the signed-in account on every read. */
export default function ScanPayment() {
  useLocale()
  const [ticket, setTicket] = useState('')
  const [intent, setIntent] = useState<PaymentHandoff | null>(null)
  const [product, setProduct] = useState<VirtualPayProduct | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const active = useRef(true)
  const lock = useRef(false)
  useUnload(() => {
    active.current = false
  })

  async function load(value: string) {
    if (!/^[a-f0-9]{32}$/.test(value)) {
      setError(t('scanPayment.invalid'))
      return
    }
    if (!authApi.isLoggedIn()) return
    setLoading(true)
    setError('')
    try {
      const [state, catalog] = await Promise.all([
        paymentHandoffApi.read(value),
        virtualPayApi.catalog(),
      ])
      const item = catalog.products.find(row => row.productId === state.productId)
      if (!catalog.enabled || !item) throw new Error(t('subscription.notConfigured'))
      if (active.current) {
        setIntent(state)
        setProduct(item)
      }
    } catch (cause) {
      if (active.current) {
        setIntent(null)
        setError(cause instanceof Error ? cause.message : t('scanPayment.invalid'))
      }
    } finally {
      if (active.current) setLoading(false)
    }
  }

  useLoad(params => {
    let value = params?.ticket || params?.scene || ''
    try {
      value = decodeURIComponent(value)
    } catch {
      value = ''
    }
    setTicket(value)
    void load(value)
  })

  async function pay() {
    if (lock.current || !intent || !product || !ensureRuntime()) return
    lock.current = true
    setBusy(true)
    setError('')
    try {
      const delivered = await completeHandoffPayment(ticket, () => active.current, setIntent)
      if (!active.current) return
      if (delivered) {
        await useUserStore.getState().refresh()
        if (active.current) setDone(true)
      } else setError(t('subscription.pending'))
    } catch (cause) {
      const failure = cause as { errMsg?: string; errCode?: number }
      if (active.current && failure.errCode !== -2 && !failure.errMsg?.includes('cancel')) {
        setError(cause instanceof Error ? cause.message : t('subscription.failed'))
      }
    } finally {
      lock.current = false
      if (active.current) setBusy(false)
    }
  }

  return (
    <ThemeView className="scan-payment-page">
      <NavBar title={t('scanPayment.title')} showBack />
      <View className="scan-payment-body">
        <Text className="scan-payment-brand">DinQorAI</Text>
        <Text className="scan-payment-hint">{t('scanPayment.accountHint')}</Text>

        {loading ? (
          <View className="scan-payment-skeleton">
            <SkeletonBlock height="132px" />
          </View>
        ) : null}

        {error ? (
          <View className="scan-payment-error-box">
            <Text className="scan-payment-error">{error}</Text>
          </View>
        ) : null}

        {done ? (
          <View className="scan-payment-done-box">
            <Text className="scan-payment-done-text">{t('scanPayment.done')}</Text>
          </View>
        ) : product && intent ? (
          <View className="scan-payment-summary">
            <Text className="scan-payment-name">
              {product.kind === 'points'
                ? t('wallet.quantity', { points: (product.points ?? 0) * intent.quantity })
                : product.tier}
            </Text>
            <View className="scan-payment-price-row">
              <Text className="scan-payment-currency">¥</Text>
              <Text className="scan-payment-price">
                {((product.goodsPrice * intent.quantity) / 100).toFixed(2)}
              </Text>
            </View>
            {product.kind !== 'points' ? (
              <Text className="scan-payment-duration">
                {t('subscription.duration', { days: product.durationDays })}
              </Text>
            ) : null}
          </View>
        ) : null}

        <View className="scan-payment-actions">
          {!done && product && intent ? (
            <Button block loading={busy} disabled={busy} onClick={() => void pay()}>
              {t('scanPayment.pay')}
            </Button>
          ) : !done && !loading ? (
            <Button
              block
              onClick={() => {
                if (authApi.isLoggedIn()) void load(ticket)
                else
                  void openLogin(() => {
                    void load(ticket)
                  })
              }}
            >
              {t(authApi.isLoggedIn() ? 'scanPayment.retry' : 'login.qrSignInFirst')}
            </Button>
          ) : null}

          <Button
            block
            variant="secondary"
            disabled={busy}
            onClick={() => {
              void Taro.navigateTo({ url: '/pages/orders/index' })
            }}
          >
            {t('orders.title')}
          </Button>
        </View>
      </View>
    </ThemeView>
  )
}
