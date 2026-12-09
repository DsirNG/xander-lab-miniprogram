import { request } from './http'

export type PaymentHandoff = {
  userId: number
  productId: string
  quantity: number
  outTradeNo: string | null
  expiresAt: number
}
export type PaymentHandoffScheme = PaymentHandoff & {
  ticket: string
  urlScheme: string
  serverNow?: number
}
export type PaymentHandoffQr = PaymentHandoff & {
  ticket: string
  qrCode: string
  serverNow?: number
}
export const paymentHandoffApi = {
  createQr: (productId: string, quantity = 1, outTradeNo?: string) =>
    request<PaymentHandoffQr>('/api/payment-handoffs', {
      method: 'POST',
      data: {
        productId,
        quantity,
        ...(outTradeNo ? { outTradeNo } : {}),
      },
    }),
  createScheme: (productId: string, quantity = 1, outTradeNo?: string) =>
    request<PaymentHandoffScheme>('/api/payment-handoffs', {
      method: 'POST',
      data: {
        productId,
        quantity,
        ...(outTradeNo ? { outTradeNo } : {}),
        mode: 'scheme',
      },
    }),
  read: (ticket: string) => request<PaymentHandoff>(`/api/payment-handoffs/${encodeURIComponent(ticket)}`),
  attach: (ticket: string, outTradeNo: string) => request<PaymentHandoff>(`/api/payment-handoffs/${encodeURIComponent(ticket)}`, {
    method: 'POST', data: { outTradeNo },
  }),
}
