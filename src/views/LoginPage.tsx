import { useState } from 'react'
import { useNavigate, Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/useAuth'
import { getErrorCode, getErrorMessage } from '../lib/errors'
import { resolveSafeRedirect, withRedirect } from '../lib/redirect'
import { HomeNavbar } from '../ui/HomeNavbar'
import styles from './loginPage.module.css'

export function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { login } = useAuth()

  const redirectTarget = resolveSafeRedirect(searchParams.get('redirect'))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await login(username, password)
      navigate(redirectTarget, { replace: true })
    } catch (err: unknown) {
      if (getErrorCode(err) === 'ACCOUNT_FROZEN') {
        setError('账号已被冻结，请联系管理员解除冻结')
      } else {
        setError(getErrorMessage(err, '登录失败，请检查用户名和密码'))
      }
    } finally {
      setLoading(false)
    }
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
            <h1 className={styles.title}>欢迎回来</h1>
            <p className={styles.subtitle}>登录您的 LUCENCIA 账户</p>
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>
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
              <div className={styles.passwordWrap}>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="输入您的密码"
                  required
                  autoComplete="current-password"
                  className={`${styles.input} ${styles.passwordInput}`}
                />
                <button
                  type="button"
                  className={styles.passwordToggle}
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? '隐藏密码' : '显示密码'}
                >
                  {showPassword ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {error && <div className={styles.error}>{error}</div>}

            <button
              type="submit"
              disabled={loading || !username || !password}
              className={styles.submitBtn}
            >
              {loading ? <span className={styles.spinner} /> : '登录'}
            </button>

            <p className={styles.switchText}>
              还没有账户？{' '}
              <Link to={withRedirect('/register', searchParams.get('redirect'))} className={styles.link}>立即注册</Link>
            </p>
            <p className={styles.switchText}>
              <Link to={withRedirect('/forgot-password', searchParams.get('redirect'))} className={styles.link}>忘记密码？</Link>
            </p>
          </form>
        </div>
      </main>
    </div>
  )
}
