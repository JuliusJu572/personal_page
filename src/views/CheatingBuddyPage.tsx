import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card } from '../ui/Card'
import { Container } from '../ui/Container'
import { HomeNavbar } from '../ui/HomeNavbar'
import { HomeFooter } from '../ui/HomeFooter'
import type { ClientOs } from '../lib/os'
import { useReleases } from '../lib/useReleases'
import { recordEvent } from '../lib/events'
import styles from './cheatingBuddyPage.module.css'
import { getReleaseAssetUrl, type ReleaseInfo } from '../lib/releases'

const shortcuts = [
  { icon: '📸', name: '截屏预览', win: 'Ctrl + Enter', mac: 'Cmd + Enter' },
  { icon: '🖱️', name: '点击穿透', win: 'Ctrl + M', mac: 'Cmd + M' },
  { icon: '🪟', name: '窗口移动', win: 'Ctrl + 方向键', mac: 'Cmd + 方向键' },
  { icon: '🔇', name: '显示/隐藏', win: 'Ctrl + \\', mac: 'Cmd + \\' },
  { icon: '🔊', name: '系统录音', win: 'Ctrl + L', mac: 'Cmd + L' },
  { icon: '🎤', name: '麦克风录制', win: 'Ctrl + K', mac: 'Cmd + K' },
  { icon: '📝', name: '屏幕 OCR', win: 'Ctrl + ;', mac: 'Cmd + ;' },
  { icon: '⌘', name: '打开指令面板', win: 'Ctrl + P', mac: 'Cmd + P' },
  { icon: '⬆️', name: '上一条响应', win: 'Ctrl + [', mac: 'Cmd + [' },
  { icon: '⬇️', name: '下一条响应', win: 'Ctrl + ]', mac: 'Cmd + ]' },
  { icon: '↕️', name: '响应滚动', win: 'Ctrl + Shift + 方向键', mac: 'Cmd + Shift + 方向键' },
  { icon: '🗑️', name: '清空本场问答', win: "Ctrl + '", mac: "Cmd + '" },
  { icon: '🧹', name: '清空快捷录音文字', win: 'Ctrl + Shift + L', mac: 'Cmd + Shift + L' },
  { icon: '💬', name: '发送文本', win: 'Enter', mac: 'Enter' },
  { icon: '↩️', name: '文本换行', win: 'Shift + Enter', mac: 'Shift + Enter' },
]

function InstallerInfo({ release, os }: { release: ReleaseInfo; os: ClientOs }) {
  const [copied, setCopied] = useState('')
  const file = release.files?.[os]
  const digest = file?.sha256
  const platform = os === 'mac' ? 'macOS' : 'Windows'
  const signature = release.version === '6.1.0' && (os === 'mac' ? '已签名并通过 Apple 公证' : '未提供数字签名，系统可能提示未知发布者')
  if (!file && !signature) return null

  async function copy() {
    if (!digest) return
    try {
      await navigator.clipboard.writeText(digest)
      setCopied('已复制校验值')
    } catch {
      setCopied('请手动复制上方校验值')
    }
  }

  return (
    <div className={styles.installerInfo}>
      {file && <span>{(file.bytes / 1024 / 1024).toFixed(1)} MiB</span>}
      {signature && <span>{signature}</span>}
      {digest && <details>
        <summary>查看 SHA-256 校验值</summary>
        <code data-sha-platform={os}>{digest}</code>
        <button type="button" onClick={copy} aria-label={`复制 ${platform} v${release.version} 校验值`}>复制校验值</button>
        <span role="status">{copied}</span>
      </details>}
    </div>
  )
}

export function CheatingBuddyPage() {
  const { detectedOs, rows, preferred, latest, loading, failed, recommendation, retry } = useReleases()
  const [selectedOs, setSelectedOs] = useState<ClientOs>(() => detectedOs ?? 'windows')
  const [copyHint, setCopyHint] = useState('复制下载页链接')
  async function copyDownloadLink() {
    try {
      await navigator.clipboard.writeText(new URL('/download', location.origin).href)
      setCopyHint('已复制，在电脑浏览器中打开')
    } catch {
      setCopyHint('请复制浏览器地址栏中的链接')
    }
  }

  const renderReleaseDownloads = (release: ReleaseInfo, isLatest: boolean) => {
    const order: ClientOs[] = detectedOs === 'mac' ? ['mac', 'windows'] : ['windows', 'mac']
    const available = order.filter((os) => release.assets[os])

    return (
      <Card
        key={release.version}
        className={[
          styles.releasePanel,
          isLatest ? styles.releasePanelLatest : styles.releasePanelPrevious,
        ].join(' ')}
      >
        <div className={styles.releasePanelHeader}>
          <div>
            <span className={styles.releasePanelLabel}>{isLatest ? '可用稳定版' : '历史稳定版'}</span>
            <strong className={styles.releasePanelVersion}>v{release.version}</strong>
          </div>
          <span className={styles.releasePanelBadge}>{isLatest ? '可下载' : '可回退'}</span>
        </div>
        <div className={styles.releasePanelActions}>
          {available.map((os) => {
            const isPrimaryOs = preferred?.[os] === release.version && os === detectedOs
            return (
              <div key={os} className={styles.installer}>
                <a
                  onClick={() => recordEvent('download', 'general')}
                  href={getReleaseAssetUrl(release, os)}
                  className={[
                    styles.downloadBtn,
                    isPrimaryOs ? styles.downloadBtnHighlighted : styles.downloadBtnSecondary,
                  ].join(' ')}
                  aria-label={`下载 ${os === 'mac' ? 'macOS' : 'Windows'} v${release.version}`}
                >
                  <span className={styles.downloadBtnLabel}>
                    <span>{os === 'mac' ? 'macOS (Apple Silicon)' : 'Windows x64'}</span>
                    {isPrimaryOs && <span className={styles.currentOsPill}>当前系统</span>}
                    {preferred?.[os] !== release.version && <span>回退版</span>}
                  </span>
                  <span>下载 ↓</span>
                </a>
                <InstallerInfo release={release} os={os} />
              </div>
            )
          })}
          {available.length === 0 && <p className={styles.releaseLoading}>此版本安装包暂不可用</p>}
        </div>
      </Card>
    )
  }

  return (
    <div className={styles.page}>
      <HomeNavbar />
      <Container className={styles.container}>
        <header className={styles.hero}>
          <div className={styles.heroContent}>
            <div className={styles.heroImageWrapper}>
              <img
                className={styles.heroImage}
                src="/lucencia_hero.png"
                alt="Lucencia 桌面客户端"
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
              会议、答辩与学习实时 AI Copilot — 提供双通道语音转写、屏幕图文解析与专属知识库上下文辅助，让每一次沟通清晰高效。
            </p>
          </div>
        </header>

        <section className={styles.section}>
          <div className={styles.downloadHeading}>
            <div>
              <h2 className={styles.sectionTitle}>客户端下载</h2>
              <p className={styles.downloadIntro}>
                {recommendation}
              </p>
            </div>
            <button type="button" className={styles.retryBtn} onClick={copyDownloadLink}>{copyHint}</button>
            {!loading && !failed && detectedOs && !preferred?.[detectedOs] && <button type="button" className={styles.retryBtn} onClick={retry}>重试</button>}
          </div>

          <div className={styles.releaseGrid}>
            {rows.map(release => renderReleaseDownloads(release, Object.values(preferred ?? {}).includes(release.version)))}
            {loading && (
              <Card className={styles.releasePanel}>
                <p className={styles.releaseLoading}>正在获取可用版本…</p>
              </Card>
            )}
            {!loading && failed && (
              <Card className={styles.releasePanel}>
                <p className={styles.releaseLoading}>暂时无法拉取安装包列表，请检查网络连接或稍后重试。</p>
                <div className={styles.retryWrap}>
                  <button type="button" className={styles.retryBtn} onClick={retry}>
                    重新获取版本
                  </button>
                </div>
              </Card>
            )}
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>系统要求与架构说明</h2>
          <div className={styles.reqGrid}>
            <Card className={styles.reqCard}>
              <div className={styles.reqHeader}>
                <h3 className={styles.reqTitle}>macOS</h3>
                <span className={styles.reqTag}>Apple Silicon 原生</span>
              </div>
              <ul className={styles.reqList}>
                <li>系统版本：macOS 13.0 (Ventura) 及以上</li>
                <li>芯片架构：原生支持 Apple Silicon；Intel Mac 暂不提供官方安装包</li>
                <li>纯文字无需收音权限。使用系统音、麦克风或截屏时，按提示在「系统设置 → 隐私与安全性」中授权。</li>
              </ul>
            </Card>

            <Card className={styles.reqCard}>
              <div className={styles.reqHeader}>
                <h3 className={styles.reqTitle}>Windows</h3>
                <span className={styles.reqTag}>x64 64-bit</span>
              </div>
              <ul className={styles.reqList}>
                <li>系统版本：Windows 10 (1903+) / Windows 11 64 位</li>
                <li>安装包类型：标准桌面安装程序（Lucencia.Setup.exe）。请核对下载来源，可展开安装包下方的 SHA-256 校验值核对文件。</li>
                <li>
                  支持系统内录与麦克风双通道实时采集，详细配置见{' '}
                  <Link to="/guide" className={styles.inlineLink}>使用说明</Link>
                </li>
              </ul>
            </Card>
          </div>
        </section>

        {latest && latest.changelog.length > 0 && (
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              更新日志 <span className={styles.changelogVersion}>v{latest.version}</span>
            </h2>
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
