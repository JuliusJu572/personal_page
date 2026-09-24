import { useState, useEffect } from 'react'
import { Card } from '../ui/Card'
import { Container } from '../ui/Container'
import { HomeNavbar } from '../ui/HomeNavbar'
import { HomeFooter } from '../ui/HomeFooter'
import styles from './cheatingBuddyPage.module.css'
import {
  fetchReleaseManifest,
  getReleaseAssetUrl,
  LATEST_RELEASE_URL,
  PREVIOUS_RELEASE_URL,
  type ReleaseInfo,
} from '../lib/releases'

const shortcuts = [
  { icon: '📸', name: '截屏识别', win: 'Ctrl + Enter', mac: 'Cmd + Enter' },
  { icon: '🖱️', name: '点击穿透', win: 'Ctrl + M', mac: 'Cmd + M' },
  { icon: '🪟', name: '窗口移动', win: 'Ctrl + 方向键', mac: 'Cmd + 方向键' },
  { icon: '🔇', name: '显示/隐藏', win: 'Ctrl + \\', mac: 'Cmd + \\' },
  { icon: '🔊', name: '系统录音', win: 'Ctrl + L', mac: 'Cmd + L' },
  { icon: '🎤', name: '麦克风录制', win: 'Ctrl + K', mac: 'Cmd + K' },
  { icon: '📝', name: '屏幕 OCR', win: 'Ctrl + ;', mac: 'Cmd + ;' },
  { icon: '📋', name: '复制内容', win: 'Ctrl + C', mac: 'Cmd + C' },
  { icon: '⬆️', name: '上一条响应', win: 'Ctrl + [', mac: 'Cmd + [' },
  { icon: '⬇️', name: '下一条响应', win: 'Ctrl + ]', mac: 'Cmd + ]' },
  { icon: '↕️', name: '响应滚动', win: 'Ctrl + Shift + 方向键', mac: 'Cmd + Shift + 方向键' },
  { icon: '🗑️', name: '清除历史', win: "Ctrl + '", mac: "Cmd + '" },
  { icon: '🧹', name: '清空转写', win: 'Ctrl + Shift + L', mac: 'Cmd + Shift + L' },
  { icon: '💬', name: '发送文本', win: 'Enter', mac: 'Enter' },
  { icon: '↩️', name: '文本换行', win: 'Shift + Enter', mac: 'Shift + Enter' },
]

export function CheatingBuddyPage() {
  const [selectedOs, setSelectedOs] = useState<'windows' | 'mac'>(() => {
    if (typeof navigator === 'undefined') return 'windows'
    const ua = navigator.userAgent.toLowerCase()
    return ua.includes('mac os') || ua.includes('macintosh') ? 'mac' : 'windows'
  })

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

  const renderReleaseDownloads = (release: ReleaseInfo, isLatest: boolean) => (
    <Card className={[styles.releasePanel, isLatest ? styles.releasePanelLatest : styles.releasePanelPrevious].join(' ')}>
      <div className={styles.releasePanelHeader}>
        <div>
          <span className={styles.releasePanelLabel}>{isLatest ? '最新稳定版' : '上一稳定版'}</span>
          <strong className={styles.releasePanelVersion}>v{release.version}</strong>
        </div>
        <span className={styles.releasePanelBadge}>{isLatest ? '推荐' : '可回退'}</span>
      </div>
      <div className={styles.releasePanelActions}>
        {release.assets.windows && <a href={getReleaseAssetUrl(release, 'windows')} className={styles.downloadBtn} aria-label={`下载 Windows v${release.version}`}>
          <span>🪟 Windows</span><span>下载 ↓</span>
        </a>}
        {release.assets.mac && <a href={getReleaseAssetUrl(release, 'mac')} className={styles.downloadBtn} aria-label={`下载 macOS v${release.version}`}>
          <span> macOS</span><span>下载 ↓</span>
        </a>}
        {!release.assets.windows && !release.assets.mac && <p className={styles.releaseLoading}>此版本安装包暂不可用</p>}
      </div>
    </Card>
  )

  return (
    <div className={styles.page}>
      <HomeNavbar />
      <Container>
        <header className={styles.hero}>
        <div className={styles.heroContent}>
          <div className={styles.heroImageWrapper}>
            <img
              className={styles.heroImage}
              src="/lucencia_hero.png"
              alt="Lucencia"
              width={2662}
              height={2252}
            />
          </div>
          <h1 className={styles.title}>
            <span className={styles.titleEn}>Lucencia</span>
            <span className={styles.titleSep}> · </span>
            <span className={styles.titleCn}>露森西娅</span>
          </h1>
          <p className={styles.desc}>
            智能会议辅助 AI 助手 — 提供实时转写、屏幕智能解析与知识库集成，让每一次协作都清晰高效。
          </p>
        </div>
      </header>

      <section className={styles.section}>
        <div className={styles.downloadHeading}>
          <div>
            <h2 className={styles.sectionTitle}>客户端下载</h2>
            <p className={styles.downloadIntro}>默认推荐最新版本；如果遇到兼容性问题，可以直接回退到上一版。</p>
          </div>
          <span className={styles.downloadHint}>Windows · macOS</span>
        </div>
        <div className={styles.releaseGrid}>
          {latest && renderReleaseDownloads(latest, true)}
          {previous && previous.version !== latest?.version && renderReleaseDownloads(previous, false)}
          {!latest && <Card className={styles.releasePanel}><p className={styles.releaseLoading}>正在获取可用版本…</p></Card>}
        </div>
      </section>

      {latest && latest.changelog.length > 0 && (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>更新日志 <span className={styles.changelogVersion}>v{latest.version}</span></h2>
          <Card className={styles.changelogCard}>
            <ul className={styles.changelogList}>
              {latest.changelog.map((item, i) => (
                <li key={i} className={styles.changelogItem}>
                  <span className={styles.changelogDot} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}

      <section className={styles.section}>
        <div className={styles.shortcutsHeader}>
          <h2 className={styles.sectionTitle}>快捷键</h2>
          <div className={styles.osToggle} role="tablist" aria-label="选择操作系统">
            <button
              type="button"
              className={[styles.osBtn, selectedOs === 'windows' ? styles.osBtnActive : ''].filter(Boolean).join(' ')}
              aria-pressed={selectedOs === 'windows'}
              onClick={() => setSelectedOs('windows')}
            >
              Windows
            </button>
            <button
              type="button"
              className={[styles.osBtn, selectedOs === 'mac' ? styles.osBtnActive : ''].filter(Boolean).join(' ')}
              aria-pressed={selectedOs === 'mac'}
              onClick={() => setSelectedOs('mac')}
            >
              macOS
            </button>
          </div>
        </div>

        <Card className={styles.shortcutsCard}>
          <div className={styles.shortcutsGrid}>
            {shortcuts.map((s) => (
              <div key={s.name} className={styles.shortcutRow}>
                <span className={styles.shortcutIcon}>{s.icon}</span>
                <span className={styles.shortcutName}>{s.name}</span>
                <kbd className={styles.shortcutKey}>
                  {selectedOs === 'windows' ? s.win : s.mac}
                </kbd>
              </div>
            ))}
          </div>
        </Card>
      </section>
      </Container>
      <HomeFooter />
    </div>
  )
}
