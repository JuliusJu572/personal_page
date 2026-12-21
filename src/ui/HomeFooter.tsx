import { Link } from 'react-router-dom'
import { LucenciaBrandLockup } from './LucenciaBrandMark'
import styles from './homeFooter.module.css'

export function HomeFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerLine} />
      <div className={styles.footerInner}>
        <div className={styles.footerLeft}>
          <Link to="/" className={styles.brand} aria-label="Lucencia 首页">
            <LucenciaBrandLockup size="sm" />
          </Link>
          <span className={styles.brandSub}>会议 · 答辩 · 学习实时 AI Copilot</span>
        </div>

        <nav className={styles.footerLinks} aria-label="页脚导航">
          <Link to="/features" className={styles.footerLink}>核心功能</Link>
          <Link to="/pricing" className={styles.footerLink}>定价</Link>
          <Link to="/download" className={styles.footerLink}>下载客户端</Link>
          <Link to="/guide" className={styles.footerLink}>使用说明</Link>
          <Link to="/brand-story" className={styles.footerLink}>品牌故事</Link>
          <Link to="/terms" className={styles.footerLink}>用户服务协议</Link>
          <Link to="/privacy" className={styles.footerLink}>隐私政策</Link>
          <a href="mailto:support@daedalustech.cn" className={styles.footerLink}>support@daedalustech.cn</a>
        </nav>

        <div className={styles.footerRight}>
          <span className={styles.company}>上海岱达罗智信息科技有限公司</span>
          <span className={styles.companyEn}>Shanghai Daedalus Intelligence Technology Co., Ltd.</span>
          <span className={styles.copyright}>© {new Date().getFullYear()} Shanghai Daedalus Intelligence Technology Co., Ltd.</span>
          <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer" className={styles.icp}>
            沪ICP备2026017509号-1
          </a>
        </div>
      </div>
    </footer>
  )
}
