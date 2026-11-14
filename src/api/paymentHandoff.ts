import { request } from './http'

export type PaymentHandoff = {
  userId: number
  productId: string
  quantity: number
  outTradeNo: string | null
  expiresAt: number
}
export const paymentHandoffApi = {
  read: (ticket: string) => request<PaymentHandoff>(`/api/payment-handoffs/${encodeURIComponent(ticket)}`),
  attach: (ticket: string, outTradeNo: string) => request<PaymentHandoff>(`/api/payment-handoffs/${encodeURIComponent(ticket)}`, {
    method: 'POST', data: { outTradeNo },
  }),
}
