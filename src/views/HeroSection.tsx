import { Link } from 'react-router-dom'
import { WorldMapParticles } from './WorldMapParticles'
import { LucenciaLogoText } from './LucenciaLogoText'
import type { ClientOs } from '../lib/os'
import { useReleases } from '../lib/useReleases'
import { recordEvent } from '../lib/events'
import styles from './heroSection.module.css'
import { getReleaseAssetUrl, type ReleaseInfo } from '../lib/releases'

export function HeroSection() {
  const { detectedOs, rows, preferred, latest, loading, failed, recommendation, retry } = useReleases()

  const renderPlatformLink = (release: ReleaseInfo, platform: ClientOs) => {
    const isRecommendedOs = preferred?.[platform] === release.version && platform === detectedOs
    const isMac = platform === 'mac'

    return (
      <a
        key={platform}
        onClick={() => recordEvent('download', 'general')}
        href={getReleaseAssetUrl(release, platform)}
        className={[
          styles.downloadBtn,
          isRecommendedOs ? styles.downloadBtnPrimary : undefined,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {isMac ? (
          <svg
            className={styles.btnIcon}
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 2C6.477 2 2 6.145 2 11.24c0 2.885 1.41 5.45 3.62 7.16A9.03 9.03 0 0 1 12 19c2.27 0 4.36-.68 6.08-1.84C20.39 16.57 22 13.99 22 11.24 22 6.145 17.523 2 12 2z" />
            <path d="M12 18.5V22m-3-2h6" />
          </svg>
        ) : (
          <svg
            className={styles.btnIcon}
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="2" y="3" width="20" height="14" rx="2" />
            <path d="M8 21h8m-4-4v4" />
          </svg>
        )}
        <div className={styles.btnText}>
          <div className={styles.btnNameRow}>
            <span>{isMac ? 'macOS' : 'Windows'}</span>
            {isRecommendedOs && <span className={styles.osMatchTag}>当前系统</span>}
            {preferred?.[platform] !== release.version && <span className={styles.osMatchTag}>回退版</span>}
          </div>
          <div className={styles.btnSubtext}>
            {isMac ? 'Apple Silicon' : release.version === '6.1.0' ? 'x64 · 未签名' : 'Windows 10 / 11 (64-bit)'}
          </div>
        </div>
        <span className={styles.btnArrow}>↓</span>
      </a>
    )
  }

  const renderRelease = (release: ReleaseInfo, isLatest: boolean) => {
    const order: ClientOs[] = detectedOs === 'mac' ? ['mac', 'windows'] : ['windows', 'mac']
    const available = order.filter((os) => release.assets[os])

    return (
      <div
        key={release.version}
        className={[
          styles.releaseBlock,
          isLatest ? styles.releaseBlockLatest : styles.releaseBlockPrevious,
        ].join(' ')}
      >
        <div className={styles.releaseMeta}>
          <div>
            <div className={styles.releaseLabel}>{isLatest ? '可用稳定版' : '历史稳定版'}</div>
            <div className={styles.releaseVersion}>v{release.version}</div>
          </div>
          <span className={isLatest ? styles.releaseBadge : styles.releaseFallbackBadge}>
            {isLatest ? '可下载' : '可回退'}
          </span>
        </div>
        <div className={styles.releaseActions}>
          {available.map((platform) => renderPlatformLink(release, platform))}
          {available.length === 0 && (
            <p className={styles.releaseLoading}>此版本安装包暂不可用</p>
          )}
        </div>
      </div>
    )
  }

  return (
    <section className={styles.hero} id="hero-download">
      <div className={styles.bgLayer}>
        <WorldMapParticles />
      </div>

      <div className={styles.content}>
        <div className={styles.logoArea} aria-hidden="true">
          <LucenciaLogoText />
        </div>

        <div className={styles.bodyRow}>
          <div className={styles.left}>
            <div className={styles.eyebrow}>
              <span className={styles.eyebrowDot} />
              <span>Real-Time Desktop AI Copilot</span>
            </div>
            <h1 className={styles.heroTitle}>
              会议、答辩与学习的
              <span className={styles.heroTitleAccent}>实时 AI Copilot</span>
            </h1>
            <p className={styles.subtitleCn}>
              融合多语种实时语音转写、屏幕图文智能解析与专属知识库，在每一次关键讨论与求知时刻为你即时提供清晰思路。
            </p>
            <div className={styles.tags}>
              <span className={styles.tag}>实时双通道转写</span>
              <span className={styles.tag}>截屏 / OCR 解析</span>
              <span className={styles.tag}>知识库上下文</span>
              <span className={styles.tag}>桌面点击穿透</span>
              <span className={styles.tag}>自定义场景提示词</span>
              <span className={styles.tag}>macOS &amp; Windows</span>
            </div>
            <div className={styles.heroQuickLinks}>
              <Link to="/features" className={styles.secondaryAction}>探索核心能力</Link>
              <Link to="/pricing" className={styles.secondaryAction}>查看套餐定价</Link>
            </div>
          </div>

          <div className={styles.right}>
            <div className={styles.ctaCard}>
              <div className={styles.ctaHeading}>
                <div>
                  <h2 className={styles.ctaTitle}>下载桌面客户端</h2>
                  <p className={styles.ctaHint}>
                    {recommendation}
                  </p>
                </div>
                {latest && <span className={styles.ctaVersion}>v{latest.version}</span>}
              </div>

              <div className={styles.releaseList}>
                {rows.map(release => renderRelease(release, Object.values(preferred ?? {}).includes(release.version)))}
                {loading && <div className={styles.releaseLoading}>正在获取可用版本…</div>}
                {!loading && (failed || !latest) && (
                  <div className={styles.fallbackBox}>
                    <p className={styles.fallbackText}>
                      暂时无法检查版本，请稍后重试。
                    </p>
                    <Link to="/download" className={[styles.downloadBtn, styles.downloadBtnPrimary].join(' ')}>
                      <div className={styles.btnText}>
                        <div>前往客户端下载页</div>
                        <div className={styles.btnSubtext}>
                          支持 {detectedOs === 'mac' ? 'macOS / Windows' : 'Windows / macOS'} 安装包与更新日志
                        </div>
                      </div>
                      <span className={styles.btnArrow}>→</span>
                    </Link>
                  </div>
                )}
              </div>

              <div className={styles.ctaFooter}>
                {failed && <button type="button" className={styles.ctaFooterLink} onClick={retry}>重试</button>}
                <Link to="/download" className={styles.ctaFooterLink}>系统要求、安装包校验与历史版本 →</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
