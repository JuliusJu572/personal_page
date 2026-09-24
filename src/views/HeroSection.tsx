import { useState, useEffect } from 'react'
import { WorldMapParticles } from './WorldMapParticles'
import { LucenciaLogoText } from './LucenciaLogoText'
import styles from './heroSection.module.css'
import {
  fetchReleaseManifest,
  getReleaseAssetUrl,
  LATEST_RELEASE_URL,
  PREVIOUS_RELEASE_URL,
  type ReleaseInfo,
} from '../lib/releases'

export function HeroSection() {
  const [releases, setReleases] = useState<{ latest: ReleaseInfo | null; previous: ReleaseInfo | null }>({
    latest: null,
    previous: null,
  })

  useEffect(() => {
    fetchReleaseManifest(LATEST_RELEASE_URL)
      .then((latest) => setReleases((current) => ({ ...current, latest })))
      .catch(() => {})
    fetchReleaseManifest(PREVIOUS_RELEASE_URL)
      .then((previous) => setReleases((current) => ({ ...current, previous })))
      .catch(() => {})
  }, [])

  const { latest, previous } = releases

  const renderRelease = (release: ReleaseInfo, isLatest: boolean) => (
    <div className={[styles.releaseBlock, isLatest ? styles.releaseBlockLatest : styles.releaseBlockPrevious].join(' ')}>
      <div className={styles.releaseMeta}>
        <div>
          <div className={styles.releaseLabel}>{isLatest ? '最新稳定版' : '上一稳定版'}</div>
          <div className={styles.releaseVersion}>v{release.version}</div>
        </div>
        <span className={isLatest ? styles.releaseBadge : styles.releaseFallbackBadge}>
          {isLatest ? '推荐' : '可回退'}
        </span>
      </div>
      <div className={styles.releaseActions}>
        {release.assets.windows && <a href={getReleaseAssetUrl(release, 'windows')} className={[styles.downloadBtn, isLatest ? styles.downloadBtnPrimary : ''].filter(Boolean).join(' ')}>
          <svg className={styles.btnIcon} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4"/></svg>
          <div className={styles.btnText}>
            <div>Windows</div>
            <div className={styles.btnSubtext}>Windows 10 / 11</div>
          </div>
          <span className={styles.btnArrow}>↓</span>
        </a>}
        {release.assets.mac && <a href={getReleaseAssetUrl(release, 'mac')} className={[styles.downloadBtn, isLatest ? styles.downloadBtnPrimary : ''].filter(Boolean).join(' ')}>
          <svg className={styles.btnIcon} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2C6.477 2 2 6.145 2 11.24c0 2.885 1.41 5.45 3.62 7.16A9.03 9.03 0 0 1 12 19c2.27 0 4.36-.68 6.08-1.84C20.39 16.57 22 13.99 22 11.24 22 6.145 17.523 2 12 2z"/><path d="M12 18.5V22m-3-2h6"/></svg>
          <div className={styles.btnText}>
            <div>macOS</div>
            <div className={styles.btnSubtext}>Apple Silicon (M)</div>
          </div>
          <span className={styles.btnArrow}>↓</span>
        </a>}
        {!release.assets.windows && !release.assets.mac && <p className={styles.releaseLoading}>此版本安装包暂不可用</p>}
      </div>
    </div>
  )

  return (
    <section className={styles.hero} id="hero-download">
      <div className={styles.bgLayer}>
        <WorldMapParticles />
      </div>

      <div className={styles.content}>
        <div className={styles.logoArea}>
          <LucenciaLogoText />
        </div>

        <div className={styles.bodyRow}>
          <div className={styles.left}>
            <p className={styles.subtitleEn}>
              <span className={styles.subtitleLine1}>AI-Powered</span>
              <span className={styles.subtitleLine2}>Smart Meeting Assistant</span>
            </p>
            <p className={styles.subtitleCn}>让每一次会议与协作都清晰高效</p>
            <div className={styles.tags}>
              <span className={styles.tag}>无痕隐身</span>
              <span className={styles.tag}>实时回答</span>
              <span className={styles.tag}>自定义提示词</span>
              <span className={styles.tag}>屏幕智能识别</span>
              <span className={styles.tag}>知识库解析</span>
              <span className={styles.tag}>语音转录</span>
              <span className={styles.tag}>支持多平台</span>
            </div>
          </div>

          <div className={styles.right}>
            <div className={styles.ctaCard}>
              <div className={styles.ctaHeading}>
                <div>
                  <h3 className={styles.ctaTitle}>下载客户端</h3>
                  <p className={styles.ctaHint}>保留上一版，遇到兼容问题可随时回退</p>
                </div>
                {latest && <span className={styles.ctaVersion}>v{latest.version}</span>}
              </div>
              <div className={styles.releaseList}>
                {latest && renderRelease(latest, true)}
                {previous && previous.version !== latest?.version && renderRelease(previous, false)}
                {!latest && <div className={styles.releaseLoading}>正在获取可用版本…</div>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
