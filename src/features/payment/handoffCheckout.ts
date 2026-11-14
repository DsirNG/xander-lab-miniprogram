import Taro from '@tarojs/taro'
import { paymentHandoffApi, type PaymentHandoff } from '@/api/paymentHandoff'
import { virtualPayApi } from '@/api/virtualPay'
import { requestVirtualPayment, confirmDelivered } from '@/utils/virtualPayment'
import { t } from '@/i18n'

/** Revalidate the owner, persist the resumable order, then ask WeChat to open payment. */
export async function completeHandoffPayment(ticket: string, active: () => boolean, onOrder: (intent: PaymentHandoff) => void) {
  const state = await paymentHandoffApi.read(ticket)
  if (!active()) return false
  const login = await Taro.login()
  if (!login.code) throw new Error(t('subscription.loginFailed'))
  if (!active()) return false
  const data = await virtualPayApi.createOrder(state.productId, login.code, state.quantity, state.outTradeNo ?? undefined)
  if (!active()) return false
  const attached = await paymentHandoffApi.attach(ticket, data.outTradeNo)
  if (attached.outTradeNo !== data.outTradeNo) throw new Error(t('scanPayment.retry'))
  if (!active()) return false
  onOrder(attached)
  const status = await virtualPayApi.status(data.outTradeNo)
  if (!active()) return false
  if (status.status === 'DELIVERED') return true
  await requestVirtualPayment(data)
  if (!active()) return false
  return confirmDelivered(data.outTradeNo)
}
