import { useState, useEffect } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/useAuth'
import { LucenciaBrandLockup } from './LucenciaBrandMark'
import styles from './homeNavbar.module.css'

export function HomeNavbar({ minimal = false }: { minimal?: boolean } = {}) {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const handleLogoClick = () => {
    setMenuOpen(false)
    navigate('/')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleLogout = async () => {
    try {
      await logout()
    } catch {
      window.alert('退出登录尚未确认，请检查网络后重试。')
      return
    }
    setMenuOpen(false)
    navigate('/login', { replace: true })
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    [styles.navLink, isActive ? styles.navLinkActive : undefined].filter(Boolean).join(' ')

  return (
    <>
      <nav
        className={[styles.navbar, scrolled ? styles.navbarScrolled : undefined].filter(Boolean).join(' ')}
        aria-label="主导航"
      >
        <div className={styles.left}>
          <button type="button" className={styles.logo} onClick={handleLogoClick} aria-label="返回首页">
            <LucenciaBrandLockup size="sm" />
          </button>
          {!minimal && (
            <div className={styles.navLinks}>
              <NavLink to="/features" className={navLinkClass}>核心功能</NavLink>
              <NavLink to="/pricing" className={navLinkClass}>定价</NavLink>
              <NavLink to="/guide" className={navLinkClass}>使用说明</NavLink>
              {user && (
                <NavLink to="/knowledge-cards" className={navLinkClass}>知识卡片</NavLink>
              )}
            </div>
          )}
        </div>

        <div className={styles.right}>
          <Link to="/download" className={styles.downloadBtn}>下载客户端</Link>
          {user ? (
            <div className={styles.userArea}>
              <Link to="/dashboard" className={styles.dashboardLink}>{user.username || '工作台'}</Link>
              <button type="button" className={styles.logoutBtn} onClick={handleLogout}>退出</button>
            </div>
          ) : (
            <Link to="/login" className={styles.loginBtn}>登录</Link>
          )}

          {!minimal && (
            <button
              type="button"
              className={styles.mobileToggle}
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={menuOpen ? '关闭菜单' : '打开菜单'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? '✕' : '☰'}
            </button>
          )}
        </div>
      </nav>

      {!minimal && (
        <div className={[styles.mobileMenu, menuOpen ? styles.mobileMenuOpen : undefined].filter(Boolean).join(' ')}>
          <Link to="/features" className={styles.mobileMenuLink} onClick={() => setMenuOpen(false)}>核心功能</Link>
          <Link to="/pricing" className={styles.mobileMenuLink} onClick={() => setMenuOpen(false)}>定价</Link>
          <Link to="/guide" className={styles.mobileMenuLink} onClick={() => setMenuOpen(false)}>使用说明</Link>
          <Link to="/download" className={styles.mobileMenuLink} onClick={() => setMenuOpen(false)}>下载客户端</Link>
          {user ? (
            <>
              <Link to="/knowledge-cards" className={styles.mobileMenuLink} onClick={() => setMenuOpen(false)}>知识卡片</Link>
              <Link to="/dashboard" className={styles.mobileMenuLink} onClick={() => setMenuOpen(false)}>
                工作台 · {user.username}
              </Link>
              <button type="button" className={styles.mobileLogoutBtn} onClick={handleLogout}>退出登录</button>
            </>
          ) : (
            <Link to="/login" className={styles.mobileMenuLink} onClick={() => setMenuOpen(false)}>登录</Link>
          )}
        </div>
      )}
    </>
  )
}
