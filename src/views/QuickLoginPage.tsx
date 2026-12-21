import { useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { useAuth } from '../lib/useAuth'
import { api } from '../lib/api'
import { getErrorCode, getErrorMessage } from '../lib/errors'
import { HomeNavbar } from '../ui/HomeNavbar'
import styles from './quickLoginPage.module.css'

export function QuickLoginPage() {
  const [searchParams] = useSearchParams()
  const code = searchParams.get('code') || ''
  const [receipt, setReceipt] = useState<'waiting' | 'received' | 'expired' | 'unavailable'>('waiting')
  const { user, loading, login, logout } = useAuth()

  const [authorizing, setAuthorizing] = useState(false)
  const [authorized, setAuthorized] = useState(false)
  const [error, setError] = useState('')

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)

  useEffect(() => {
    if (!authorized) return
    const controller = new AbortController()
    const deadline = Date.now() + 32_000
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      try {
        const result = await api.getAuthorizationState(code, controller.signal)
        if (controller.signal.aborted) return
        if (result.status !== 'waiting') {
          setReceipt(result.status)
          return
        }
      } catch {
        if (controller.signal.aborted) return
      }
      if (Date.now() >= deadline) setReceipt('unavailable')
      else timer = setTimeout(poll, 1500)
    }
    void poll()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [authorized, code])

  async function handleAuthorize() {
    if (!code) return
    setError('')
    setAuthorizing(true)
    try {
      await api.authorizeClient(code)
      setAuthorized(true)
    } catch (err: unknown) {
      setError(getErrorMessage(err, '授权失败，请重试'))
    } finally {
      setAuthorizing(false)
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoginLoading(true)
    try {
      await login(username, password)
      if (code) {
        await api.authorizeClient(code)
        setAuthorized(true)
      }
    } catch (err: unknown) {
      if (getErrorCode(err) === 'ACCOUNT_FROZEN') {
        setError('账号已被冻结，请联系管理员')
      } else {
        setError(getErrorMessage(err, '登录或授权失败，请重试'))
      }
    } finally {
      setLoginLoading(false)
    }
  }

  async function handleSwitchAccount() {
    setError('')
    try { await logout() } catch { setError('退出登录尚未确认，请检查网络后重试。') }
  }

  if (!code) {
    return (
      <div className={styles.page}>
        <HomeNavbar minimal />
        <main className={styles.main}>
          <div className={styles.card}>
            <div className={styles.header}>
              <div className={styles.logoIcon}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  <path d="M2 17l10 5 10-5" />
                  <path d="M2 12l10 5 10-5" />
                </svg>
              </div>
              <h1 className={styles.title}>无效链接</h1>
              <p className={styles.subtitle}>缺少授权码参数，请从 Lucencia 客户端发起快速登录</p>
            </div>
            <p className={styles.switchText}>
              <Link to="/login" className={styles.link}>前往登录页</Link>
            </p>
          </div>
        </main>
      </div>
    )
  }

  if (loading) {
    return (
      <div className={styles.page}>
        <HomeNavbar minimal />
        <main className={styles.main}>
          <div className={styles.card}>
            <div className={styles.header}>
              <div className={styles.logoIcon}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  <path d="M2 17l10 5 10-5" />
                  <path d="M2 12l10 5 10-5" />
                </svg>
              </div>
              <h1 className={styles.title}>加载中...</h1>
            </div>
          </div>
        </main>
      </div>
    )
  }

  if (authorized) {
    return (
      <div className={styles.page}>
        <HomeNavbar minimal />
        <main className={styles.main}>
          <div className={styles.card}>
            <div className={styles.header}>
              <div className={styles.logoIcon}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              </div>
              <h1 className={styles.title}>{receipt === 'received' ? '客户端已接收' : receipt === 'waiting' ? '授权成功' : '尚未确认接收'}</h1>
              <p className={styles.subtitle} role="status">
                {receipt === 'received' ? '请返回 Lucencia 客户端继续。' : receipt === 'waiting' ? '等待客户端领取授权，请保持客户端开启。'
                  : '请先查看客户端。如果仍未登录，请从客户端重新发起快速登录。'}
              </p>
            </div>
            <div className={styles.successBox}>
              <Link to="/dashboard" className={styles.link}>前往工作台</Link>
            </div>
          </div>
        </main>
      </div>
    )
  }

  if (user) {
    return (
      <div className={styles.page}>
        <HomeNavbar minimal />
        <main className={styles.main}>
          <div className={styles.card}>
            <div className={styles.header}>
              <div className={styles.logoIcon}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  <path d="M2 17l10 5 10-5" />
                  <path d="M2 12l10 5 10-5" />
                </svg>
              </div>
              <h1 className={styles.title}>授权客户端登录</h1>
              <p className={styles.subtitle}>Lucencia 客户端正在请求登录您的账户</p>
            </div>
            <div className={styles.body}>
              <div className={styles.userInfo}>
                <div className={styles.userName}>{user.username}</div>
                {user.email && <div className={styles.userEmail}>{user.email}</div>}
              </div>

              {error && <div className={styles.error}>{error}</div>}

              <button
                type="button"
                className={styles.authorizeBtn}
                onClick={handleAuthorize}
                disabled={authorizing}
              >
                {authorizing ? <span className={styles.spinner} /> : '授权登录'}
              </button>

              <button
                type="button"
                className={styles.switchAccountBtn}
                onClick={handleSwitchAccount}
                disabled={authorizing}
              >
                切换账号
              </button>

              <p className={styles.hint}>
                点击授权后，Lucencia 客户端将使用您的账户自动登录。
              </p>
            </div>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <HomeNavbar minimal />
      <main className={styles.main}>
        <div className={styles.card}>
          <div className={styles.header}>
            <div className={styles.logoIcon}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
            </div>
            <h1 className={styles.title}>快速登录</h1>
            <p className={styles.subtitle}>登录后将自动授权 Lucencia 客户端</p>
          </div>

          <form onSubmit={handleLogin} className={styles.body}>
            <div className={styles.field}>
              <label htmlFor="username" className={styles.label}>用户名 / 邮箱</label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="输入您的用户名或邮箱"
                required
                autoComplete="username"
                className={styles.input}
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="password" className={styles.label}>密码</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="输入您的密码"
                required
                autoComplete="current-password"
                className={styles.input}
              />
            </div>

            {error && <div className={styles.error}>{error}</div>}

            <button
              type="submit"
              disabled={loginLoading || !username || !password}
              className={styles.authorizeBtn}
            >
              {loginLoading ? <span className={styles.spinner} /> : '登录并授权'}
            </button>

            <p className={styles.switchText}>
              <Link to={`/forgot-password?redirect=${encodeURIComponent('/quick-login?code=' + encodeURIComponent(code))}`} className={styles.link}>忘记密码</Link>
              {' · '}还没有账户？{' '}
              <Link to={`/register?code=${encodeURIComponent(code)}`} className={styles.link}>
                立即注册
              </Link>
            </p>
          </form>
        </div>
      </main>
    </div>
  )
}
