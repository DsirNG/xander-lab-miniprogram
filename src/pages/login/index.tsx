import { ThemeView } from '@/components/ThemeView'
import { takeLoginContinuation } from '@/utils/loginPrompt'
import { Button, Input, Text, View } from '@tarojs/components'
import Taro, { useLoad, useUnload } from '@tarojs/taro'
import { useEffect, useRef, useState } from 'react'
import { authApi, type UserInfo } from '@/api/auth'
import { NavBar } from '@/components/NavBar'
import { t, useLocale } from '@/i18n'
import { useUserStore } from '@/store/user'
import './index.scss'

type Mode = 'wechat' | 'sms' | 'bind' | 'confirm-link' | 'password'

const PHONE_PATTERN = /^1[3-9]\d{9}$/
const SIX_DIGIT_PATTERN = /^\d{6}$/

function isValidPhone(value: string): boolean {
  return PHONE_PATTERN.test(value.trim())
}

export default function Login() {
  useLocale()
  const supportsWechatLogin = Taro.getEnv() === Taro.ENV_TYPE.WEAPP
  const setUser = useUserStore(state => state.setUser)
  const [mode, setMode] = useState<Mode>(supportsWechatLogin ? 'wechat' : 'sms')
  const [account, setAccount] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  // 手机号登录与强制绑定共用短信输入状态
  const [pendingBindToken, setPendingBindToken] = useState('')
  const [phone, setPhone] = useState('')
  const [smsCode, setSmsCode] = useState('')
  const [smsChallenge, setSmsChallenge] = useState('')
  const [smsCountdown, setSmsCountdown] = useState(0)
  const [sendingCode, setSendingCode] = useState(false)
  const [confirmLinkState, setConfirmLinkState] = useState<{
    token: string
    nickname: string
    phoneMasked: string
  } | null>(null)

  const [agreed, setAgreed] = useState(false)
  const [existingOnly, setExistingOnly] = useState(false)
  const active = useRef(true)
  const loginBusy = useRef(false)
  const showToast = (title: string) => {
    if (active.current) Taro.showToast({ title, icon: 'none' })
  }

  const resetSmsFields = () => {
    setPhone('')
    setSmsCode('')
    setSmsChallenge('')
  }

  useLoad(params => {
    if (params?.pendingBindToken) {
      let decoded = params.pendingBindToken
      try {
        decoded = decodeURIComponent(params.pendingBindToken)
      } catch {
        decoded = params.pendingBindToken
      }
      setPendingBindToken(decoded)
      setAgreed(true)
      setMode('bind')
      return
    }
    if (params?.existing === '1') {
      setExistingOnly(true)
      setMode(supportsWechatLogin ? 'wechat' : 'sms')
    }
  })

  useUnload(() => {
    active.current = false
    takeLoginContinuation()
  })

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    if (smsCountdown > 0) {
      timer = setTimeout(() => setSmsCountdown(smsCountdown - 1), 1000)
    }
    return () => {
      if (timer) clearTimeout(timer)
    }
  }, [smsCountdown])

  const finishLogin = (userInfo: UserInfo | null | undefined) => {
    if (userInfo) setUser(userInfo)
    if (!active.current) return
    const next = takeLoginContinuation()
    if (next) {
      void Taro.navigateBack()
        .then(() => next())
        .catch(() => {
          if (active.current) void Taro.reLaunch({ url: '/pages/main/index' })
        })
      return
    }
    void Taro.reLaunch({ url: '/pages/main/index' })
  }

  const enterPendingPhoneBind = (token: string | null | undefined) => {
    setPendingBindToken(token ?? '')
    resetSmsFields()
    setConfirmLinkState(null)
    setMode('bind')
  }

  const handleWechatLogin = async () => {
    if (!agreed) {
      showToast(t('login.consentRequired'))
      return
    }
    if (!active.current || loginBusy.current) return
    loginBusy.current = true
    setLoading(true)
    try {
      const loginResult = await Taro.login()
      if (!active.current) return
      if (!loginResult.code) {
        showToast(t('login.wxCredentialFailed'))
        return
      }
      const response = await authApi.wechatLogin(loginResult.code)
      if (response.pendingBind || response.pendingPhoneBind) {
        if (!active.current) return
        enterPendingPhoneBind(response.pendingBindToken)
        return
      }
      finishLogin(response.userInfo)
      showToast(t('login.loginSuccess'))
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('login.loginFailed'))
    } finally {
      loginBusy.current = false
      if (active.current) setLoading(false)
    }
  }

  const handleSendSmsCode = async () => {
    if (!agreed) {
      showToast(t('login.consentRequired'))
      return
    }
    if (sendingCode || smsCountdown > 0) return
    const trimmedPhone = phone.trim()
    if (!isValidPhone(trimmedPhone)) {
      showToast(t('login.invalidPhone'))
      return
    }
    setSendingCode(true)
    try {
      const sent = await authApi.smsSend(trimmedPhone, true)
      if (!active.current) return
      setSmsChallenge(sent.challenge)
      setSmsCode('')
      setSmsCountdown(sent.retryAfter || 60)
      showToast(t('login.codeSent'))
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('login.codeSendFailed'))
    } finally {
      if (active.current) setSendingCode(false)
    }
  }

  const handleSmsLogin = async () => {
    if (!agreed) {
      showToast(t('login.consentRequired'))
      return
    }
    const trimmedPhone = phone.trim()
    if (!isValidPhone(trimmedPhone)) {
      showToast(t('login.invalidPhone'))
      return
    }
    if (!smsChallenge || !SIX_DIGIT_PATTERN.test(smsCode.trim())) {
      showToast(t('login.codeRequired'))
      return
    }
    if (!active.current || loginBusy.current) return
    loginBusy.current = true
    setLoading(true)
    try {
      const response = await authApi.smsLogin(trimmedPhone, smsCode.trim(), smsChallenge, true)
      finishLogin(response.userInfo)
      showToast(t('login.loginSuccess'))
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('login.loginFailed'))
    } finally {
      loginBusy.current = false
      if (active.current) setLoading(false)
    }
  }

  const handleBindPhone = async () => {
    if (!agreed) {
      showToast(t('login.consentRequired'))
      return
    }
    if (!pendingBindToken) {
      showToast(t('login.bindCredentialExpired'))
      return
    }
    const trimmedPhone = phone.trim()
    if (!isValidPhone(trimmedPhone)) {
      showToast(t('login.invalidPhone'))
      return
    }
    if (!smsChallenge || !SIX_DIGIT_PATTERN.test(smsCode.trim())) {
      showToast(t('login.codeRequired'))
      return
    }
    if (!active.current || loginBusy.current) return
    loginBusy.current = true
    setLoading(true)
    try {
      const response = await authApi.bindPhone(
        pendingBindToken,
        trimmedPhone,
        smsCode.trim(),
        smsChallenge,
        true,
      )
      if (!active.current) return
      if (response.needsConfirmLink && response.confirmLinkToken) {
        setConfirmLinkState({
          token: response.confirmLinkToken,
          nickname: response.linkTarget?.nickname || 'DinQor',
          phoneMasked: response.linkTarget?.phoneMasked || trimmedPhone,
        })
        setMode('confirm-link')
        return
      }
      finishLogin(response.userInfo)
      showToast(t('login.bindSuccess'))
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('login.bindFailed'))
    } finally {
      loginBusy.current = false
      if (active.current) setLoading(false)
    }
  }

  const handleConfirmLink = async () => {
    if (!confirmLinkState?.token) {
      showToast(t('login.bindCredentialExpired'))
      return
    }
    if (!active.current || loginBusy.current) return
    loginBusy.current = true
    setLoading(true)
    try {
      const response = await authApi.confirmPhoneLink(confirmLinkState.token)
      finishLogin(response.userInfo)
      showToast(t('login.bindSuccess'))
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('login.bindFailed'))
    } finally {
      loginBusy.current = false
      if (active.current) setLoading(false)
    }
  }

  const handlePasswordLogin = async () => {
    if (!agreed) {
      showToast(t('login.consentRequired'))
      return
    }
    if (!account.trim()) {
      showToast(t('login.accountPlaceholder'))
      return
    }
    if (!password) {
      showToast(t('login.passwordPlaceholder'))
      return
    }
    if (!active.current || loginBusy.current) return
    loginBusy.current = true
    setLoading(true)
    try {
      const response = await authApi.login(account.trim(), password)
      if (response.pendingBind || response.pendingPhoneBind) {
        if (!active.current) return
        enterPendingPhoneBind(response.pendingBindToken)
        return
      }
      finishLogin(response.userInfo)
      showToast(t('login.loginSuccess'))
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('login.loginFailed'))
    } finally {
      loginBusy.current = false
      if (active.current) setLoading(false)
    }
  }

  const openLegal = (type: string) => Taro.navigateTo({ url: `/pages/legal/index?type=${type}` })

  return (
    <ThemeView className="login-page">
      <NavBar title={t('nav.login')} showBack />
      <View className="login-stage">
        <View className="login-stack">
          <Text className="login-brand">DinQor</Text>
          {!supportsWechatLogin && (mode === 'sms' || mode === 'password') ? (
            <View className="segmented login-mode-tabs" role="tablist">
              <View
                className={`segment login-mode-tab ${mode === 'sms' ? 'active' : ''}`}
                role="tab"
                ariaRole="tab"
                aria-selected={mode === 'sms'}
                onClick={() => {
                  if (mode !== 'sms') {
                    resetSmsFields()
                    setMode('sms')
                  }
                }}
              >
                <Text>{t('login.phoneLogin')}</Text>
              </View>
              <View
                className={`segment login-mode-tab ${mode === 'password' ? 'active' : ''}`}
                role="tab"
                ariaRole="tab"
                aria-selected={mode === 'password'}
                onClick={() => {
                  if (mode !== 'password') setMode('password')
                }}
              >
                <Text>{t('login.emailLogin')}</Text>
              </View>
            </View>
          ) : null}
          {mode === 'wechat' ? (
            <>
              <Button
                className="btn btn-primary login-submit"
                loading={loading}
                disabled={!agreed || loading}
                onClick={handleWechatLogin}
              >
                {t(existingOnly ? 'login.qrLinkWechat' : 'login.wechatOneTap')}
              </Button>
              <View className="login-divider">{t('login.or')}</View>
              <Button
                className="btn btn-ghost"
                onClick={() => {
                  resetSmsFields()
                  setMode('sms')
                }}
              >
                {t('login.phoneLogin')}
              </Button>
              <Button className="btn btn-ghost login-skip" onClick={() => setMode('password')}>
                {t('login.emailLogin')}
              </Button>
            </>
          ) : null}

          {mode === 'sms' ? (
            <View className="login-form">
              <View className="form-item">
                <Text className="form-label">{t('login.phoneLabel')}</Text>
                <Input
                  className="form-input"
                  type="number"
                  maxlength={11}
                  placeholder={t('login.phonePlaceholder')}
                  value={phone}
                  onInput={e => {
                    setPhone(e.detail.value)
                    setSmsChallenge('')
                    setSmsCode('')
                  }}
                />
              </View>
              <View className="form-item">
                <Text className="form-label">{t('login.codeLabel')}</Text>
                <View className="form-code-row">
                  <Input
                    className="form-input form-code-input"
                    type="number"
                    placeholder={t('login.codePlaceholder')}
                    value={smsCode}
                    maxlength={6}
                    onInput={e => setSmsCode(e.detail.value)}
                  />
                  <Button
                    className="btn btn-ghost form-code-btn"
                    disabled={!agreed || sendingCode || smsCountdown > 0}
                    loading={sendingCode}
                    onClick={handleSendSmsCode}
                  >
                    {smsCountdown > 0 ? `${smsCountdown}s` : t('login.sendCode')}
                  </Button>
                </View>
              </View>
              <Button
                className="btn btn-primary login-submit"
                loading={loading}
                disabled={!agreed || loading || !smsChallenge}
                onClick={handleSmsLogin}
              >
                {t('login.phoneLogin')}
              </Button>
              {supportsWechatLogin ? (
                <Button className="btn btn-ghost login-skip" onClick={() => setMode('wechat')}>
                  {t('login.wechatOneTap')}
                </Button>
              ) : null}
            </View>
          ) : null}

          {mode === 'bind' ? (
            <View className="login-form">
              <Text className="login-bind-title">{t('login.bindTitle')}</Text>
              <Text className="login-bind-subtitle">{t('login.bindSubtitle')}</Text>
              <View className="form-item">
                <Text className="form-label">{t('login.phoneLabel')}</Text>
                <Input
                  className="form-input"
                  type="number"
                  maxlength={11}
                  placeholder={t('login.phonePlaceholder')}
                  value={phone}
                  onInput={e => {
                    setPhone(e.detail.value)
                    setSmsChallenge('')
                    setSmsCode('')
                  }}
                />
              </View>
              <View className="form-item">
                <Text className="form-label">{t('login.codeLabel')}</Text>
                <View className="form-code-row">
                  <Input
                    className="form-input form-code-input"
                    type="number"
                    placeholder={t('login.codePlaceholder')}
                    value={smsCode}
                    maxlength={6}
                    onInput={e => setSmsCode(e.detail.value)}
                  />
                  <Button
                    className="btn btn-ghost form-code-btn"
                    disabled={!agreed || sendingCode || smsCountdown > 0}
                    loading={sendingCode}
                    onClick={handleSendSmsCode}
                  >
                    {smsCountdown > 0 ? `${smsCountdown}s` : t('login.sendCode')}
                  </Button>
                </View>
              </View>
              <Button
                className="btn btn-primary login-submit"
                loading={loading}
                disabled={!agreed || loading || !smsChallenge}
                onClick={handleBindPhone}
              >
                {t('login.bindAndLogin')}
              </Button>
              <Button
                className="btn btn-ghost login-skip"
                disabled={loading}
                onClick={() => setMode(supportsWechatLogin ? 'wechat' : 'sms')}
              >
                {t('login.backToLogin')}
              </Button>
            </View>
          ) : null}

          {mode === 'confirm-link' && confirmLinkState ? (
            <View className="login-form">
              <Text className="login-bind-title">{t('login.confirmLinkTitle')}</Text>
              <Text className="login-bind-subtitle">
                {t('login.confirmLinkSubtitle', {
                  phoneMasked: confirmLinkState.phoneMasked,
                  nickname: confirmLinkState.nickname,
                })}
              </Text>
              <Button
                className="btn btn-primary login-submit"
                loading={loading}
                disabled={loading}
                onClick={handleConfirmLink}
              >
                {t('login.confirmLinkSubmit')}
              </Button>
              <Button
                className="btn btn-ghost login-skip"
                disabled={loading}
                onClick={() => {
                  setConfirmLinkState(null)
                  setMode(supportsWechatLogin ? 'wechat' : 'sms')
                }}
              >
                {t('login.backToLogin')}
              </Button>
            </View>
          ) : null}

          {mode === 'password' && (
            <View className="login-form">
              <View className="form-item">
                <Text className="form-label">{t('login.accountLabel')}</Text>
                <Input
                  className="form-input"
                  placeholder={t('login.accountPlaceholder')}
                  value={account}
                  onInput={e => setAccount(e.detail.value)}
                />
              </View>
              <View className="form-item">
                <Text className="form-label">{t('login.passwordLabel')}</Text>
                <Input
                  className="form-input"
                  placeholder={t('login.passwordPlaceholder')}
                  password
                  value={password}
                  maxlength={50}
                  onInput={e => setPassword(e.detail.value)}
                  onConfirm={handlePasswordLogin}
                />
              </View>
              <Button
                className="btn btn-primary login-submit"
                loading={loading}
                disabled={!agreed || loading}
                onClick={handlePasswordLogin}
              >
                {t('login.emailLogin')}
              </Button>
              {supportsWechatLogin ? (
                <Button className="btn btn-ghost login-skip" onClick={() => setMode('wechat')}>
                  {t('login.wechatOneTap')}
                </Button>
              ) : null}
            </View>
          )}
          <View className="login-legal">
            <View
              className={`login-legal-toggle ${agreed ? 'is-checked' : ''}`}
              ariaRole="checkbox"
              ariaLabel={t('login.consentRequired')}
              aria-checked={agreed}
              onClick={() => setAgreed(value => !value)}
            >
              <View className="login-legal-circle" />
            </View>
            <View className="login-legal-copy">
              <Text onClick={() => setAgreed(value => !value)}>{t('login.legal')}</Text>
              <Text className="login-legal-link" onClick={() => openLegal('terms')}>
                {t('login.agreement')}
              </Text>
              <Text>{t('login.and')}</Text>
              <Text className="login-legal-link" onClick={() => openLegal('privacy')}>
                {t('login.privacy')}
              </Text>
            </View>
          </View>
        </View>
      </View>
    </ThemeView>
  )
}
