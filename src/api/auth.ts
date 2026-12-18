import { request, saveTokenPair, tokenStorage, uploadFile, type TokenPair } from './http'

export type UserInfo = {
  username: string
  nickname: string
  avatar: string
  role: string
  tier: string
  tierExpiresAt: string | null
  email: string | null
  phoneBound?: boolean
  phoneMasked?: string | null
  createdAt: string
}

export type TokenResponse = {
  accessToken?: string | null
  refreshToken?: string | null
  tokenType?: string
  expiresIn?: number
  userInfo?: UserInfo | null
  needsEmailBinding?: boolean
  /** 未绑定已验证手机号时为 true，需通过 pendingBindToken 完成手机号短信绑定 */
  pendingBind?: boolean
  pendingPhoneBind?: boolean
  pendingBindToken?: string | null
  /** 手机号已归属另一未占槽位主账号时返回确认关联凭证 */
  needsConfirmLink?: boolean
  confirmLinkToken?: string
  linkTarget?: {
    nickname: string
    phoneMasked: string
  }
  identityType?: 'email' | 'wechat'
  identityDisplay?: string
}

export type QrLoginStatus = {
  status: string
  device?: { os: string; browser: string }
  createdAt?: number
  expiresAt?: number
}

export const authApi = {
  qrStatus: (ticket: string) =>
    request<QrLoginStatus>(`/api/auth/qr/status?ticket=${encodeURIComponent(ticket)}`, {
      method: 'GET',
      anonymous: true,
    }),
  confirmQrLogin: (ticket: string) =>
    request<void>(`/api/auth/qr/confirm?ticket=${encodeURIComponent(ticket)}`, { method: 'POST' }),
  /** 发送邮箱验证码（绑定流程与账号登录共用同一个 Redis 验证码） */
  sendCode: async (email: string, purpose: 'bind' | 'reset') => {
    await request<void>('/api/auth/code', {
      method: 'GET',
      data: { email, purpose },
    })
  },
  /**
   * 微信小程序登录：Taro.login() 的 code 换取平台 token。
   * - openid 已绑定有手机号的主账号 → 直接返回正式 token（自动写入本地凭证）。
   * - openid 首次登录或历史未绑手机号账号 → 返回 pendingPhoneBind=true + pendingBindToken，
   *   不签发正式凭证，由页面引导用户验证手机号完成绑定或关联既有主账号。
   */
  wechatLogin: async (code: string) => {
    const response = await request<TokenResponse>('/api/auth/wechat-login', {
      method: 'POST',
      data: { code },
    })
    if (response.accessToken) {
      saveTokenPair(response as TokenPair)
    }
    return response
  },
  /** 发送手机号短信验证码（阿里云 PNVS） */
  smsSend: (phone: string, consent: boolean) =>
    request<{ challenge: string; retryAfter: number; expiresIn: number }>('/api/auth/sms/send', {
      method: 'POST',
      data: { phone, consent },
    }),
  /** 手机号短信验证码直接登录 */
  smsLogin: async (phone: string, code: string, challenge: string, consent: boolean) => {
    const response = await request<TokenResponse>('/api/auth/sms/login', {
      method: 'POST',
      data: { phone, code, challenge, consent },
    })
    if (response.accessToken) {
      saveTokenPair(response as TokenPair)
    }
    return response
  },
  /** 非手机号登录强制绑定手机号；若手机号已属既有主账号则返回 needsConfirmLink */
  bindPhone: async (
    pendingBindToken: string,
    phone: string,
    code: string,
    challenge: string,
    consent: boolean,
  ) => {
    const response = await request<TokenResponse>('/api/auth/phone/bind', {
      method: 'POST',
      data: { pendingBindToken, phone, code, challenge, consent },
    })
    if (response.accessToken) {
      saveTokenPair(response as TokenPair)
    }
    return response
  },
  /** 确认将待绑定微信或邮箱关联至既有手机号主账号 */
  confirmPhoneLink: async (confirmLinkToken: string) => {
    const response = await request<TokenResponse>('/api/auth/phone/confirm-link', {
      method: 'POST',
      data: { confirmLinkToken },
    })
    if (response.accessToken) {
      saveTokenPair(response as TokenPair)
    }
    return response
  },
  /** 已登录的未绑定邮箱账号在安全中心补绑邮箱 */
  bindExisting: async (email: string, code: string) => {
    const response = await request<TokenResponse>('/api/auth/wechat-bind-existing', {
      method: 'POST',
      data: { email, code },
    })
    if (response.accessToken) {
      saveTokenPair(response as TokenPair)
    }
    return response
  },
  /** 账号密码登录（用户名或邮箱） */
  login: async (account: string, password: string) => {
    const response = await request<TokenResponse>('/api/auth/login', {
      method: 'POST',
      data: { type: 'password', account, password },
    })
    if (response.accessToken) {
      saveTokenPair(response as TokenPair)
    }
    return response
  },
  /** 邮箱注册（注册即登录） */
  register: async (email: string, password: string, name: string) => {
    const response = await request<TokenResponse>('/api/auth/register', {
      method: 'POST',
      data: { email, password, name },
    })
    if (response.accessToken) {
      saveTokenPair(response as TokenPair)
    }
    return response
  },
  /** 如已登录，返回当前用户信息 */
  me: () => request<UserInfo>('/api/auth/me', { method: 'GET' }),
  /** 更新昵称 / 头像 */
  updateProfile: (data: { username?: string; nickname?: string; avatar?: string }) =>
    request<UserInfo>('/api/auth/profile', { method: 'PUT', data }),
  uploadAvatar: (filePath: string) =>
    uploadFile<{ url: string }>('/api/upload/oss?type=avatar', filePath),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<void>('/api/auth/password', { method: 'PUT', data: { currentPassword, newPassword } }),
  resetPassword: (email: string, code: string, newPassword: string) =>
    request<void>('/api/auth/reset-password', {
      method: 'POST',
      data: { email, code, newPassword },
    }),
  /** 登出当前设备 */
  logout: () => {
    const pending = request<void>('/api/auth/logout', { method: 'POST' })
    tokenStorage.clear()
    return pending
  },
  isLoggedIn: () => Boolean(tokenStorage.getAccessToken()),
}
