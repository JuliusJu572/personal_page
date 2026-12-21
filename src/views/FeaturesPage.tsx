import { Link } from 'react-router-dom'
import { Container } from '../ui/Container'
import { Card } from '../ui/Card'
import styles from './featuresPage.module.css'

const features = [
  {
    id: 'voice-continuous',
    title: '在发言时间线上选段提问',
    subtitle: '系统音与麦克风',
    tagline: '谁说了什么，什么时候说的，回到原句核对。',
    description: '开会前测试两路声音。会议中按发言时间查看系统音和麦克风，标记需要跟进的原句。选择「答刚才」时，可以先看将使用的段数和时间范围。',
    icon: '🎙️',
    benefits: [
      '纯文字无需录音授权，单路音源也能工作',
      '按需切换通道、暂停和继续收音',
      '单击多选，双击可直接发送一句',
      '可选转写预览，定稿后才能选用',
    ],
    image: '/guide-images/v61/speech.png',
  },
  {
    id: 'context-stealth',
    title: '提问前，先核对资料原文',
    subtitle: '项目资料与引用',
    tagline: '为会议、演练和学习准备不同的资料。',
    description: '从本机导入文字、PDF 或 DOCX，开启引用。提问时在本地查找匹配片段。你可以核对、附上原文，或选择仅发问题。',
    icon: '📄',
    benefits: [
      '当前资料按账号、任务与项目区分',
      '保存本地预设，准备下一次讨论',
      '在线摘要可单独选择，确认后发送两栏原文',
      '回看实际发送的引用内容',
    ],
    image: '/guide-images/v61/references.png',
  },
  {
    id: 'ocr-clipboard',
    title: '截图或粘贴后，确认再发送',
    subtitle: '视觉分析与文字识别',
    tagline: '把问题和要分析的画面放在一起。',
    description: '图表可以直接交给视觉模型，文字较多的页面也可以先做在线 OCR。预览时核对截图范围并补充问题，不合适的图片可以移除。',
    icon: '📸',
    benefits: [
      '支持整屏截图、区域框选和粘贴图片',
      '在输入框中编辑粘贴的文字',
      '按需开启剪贴板候选提示',
      '在线文字识别与后续回答分别计点',
    ],
    image: '/guide-images/v61/attachment.png',
  },
  {
    id: 'thinking-models',
    title: '按问题调整模型与回答方式',
    subtitle: '模型与场景设置',
    tagline: '打开设置，返回后继续当前会话。',
    description: '可用模型由账号权益决定。常规问答可选择快速预设，复杂问题可调整模型支持的思考选项。需要缩短回答或补充实例时，选择相应的追问操作。',
    icon: '💡',
    benefits: [
      '七种场景模板，支持自定义提示词',
      '按模型能力提供思考开关或强度选项',
      '区分文字、视觉与资料解析模型',
      '查看历史回答，失败时保留问题和选段',
    ],
    image: '/guide-images/v61/settings.png',
  },
  {
    id: 'review-cards',
    title: '会后核对成果，导出复习卡片',
    subtitle: '本地复盘与可选同步',
    tagline: '从一句值得跟进的话，到下次会议的待办。',
    description: '从标记和问答整理成果草稿，回到原句核实后再勾选。需要保留时可以导出 Markdown，在浏览器中预览目录和公式。',
    icon: '📝',
    benefits: [
      '本次临时、仅留成果或保存完整文字',
      '按项目找回未决事项，逐项选择',
      '在浏览器本地编辑，确认后才写入云端',
      '遇到版本冲突时可另存一份，保留两次修改',
    ],
    image: '/guide-images/v61/review.png',
  },
]

export function FeaturesPage() {
  return (
    <Container className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroContent}>
          <h1 className={styles.title}>核心功能</h1>
          <p className={styles.subtitle}>
            从会前准备、会中提问到会后复盘。下方界面使用演示账号和示例内容。
          </p>
        </div>
      </header>

      <div className={styles.featuresContainer}>
        {features.map((feature, index) => (
          <section
            key={feature.id}
            className={`${styles.featureSection} ${index % 2 === 1 ? styles.featureSectionReverse : ''}`}
          >
            <div className={styles.featureContent}>
              <div className={styles.featureText}>
                <div className={styles.featureIcon}>{feature.icon}</div>
                <h2 className={styles.featureTitle}>{feature.title}</h2>
                <p className={styles.featureSubtitle}>{feature.subtitle}</p>
                <p className={styles.featureTagline}>{feature.tagline}</p>
                <p className={styles.featureDescription}>{feature.description}</p>
                <ul className={styles.benefitsList}>
                  {feature.benefits.map((benefit, i) => (
                    <li key={i} className={styles.benefitItem}>
                      <span className={styles.benefitIcon}>✓</span>
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className={styles.featureImage}>
                <Card className={styles.imageCard}>
                  <img
                    src={feature.image}
                    alt={feature.title}
                    className={styles.image}
                    loading="lazy"
                  />
                </Card>
              </div>
            </div>
          </section>
        ))}
      </div>

      <section className={styles.integrationSection}>
        <div className={styles.integrationContent}>
          <h2 className={styles.integrationTitle}>在常用会议工具旁打开 Lucencia</h2>
          <p className={styles.integrationText}>
            在桌面窗口查看回答，也可用快捷键隐藏窗口。共享前请预览对方可见的画面。
          </p>
          <div className={styles.platformsGrid}>
            <div className={styles.platformItem}>
              <div className={styles.platformIcon}>🎥</div>
              <span className={styles.platformName}>Zoom</span>
            </div>
            <div className={styles.platformItem}>
              <div className={styles.platformIcon}>💼</div>
              <span className={styles.platformName}>Microsoft Teams</span>
            </div>
            <div className={styles.platformItem}>
              <div className={styles.platformIcon}>📱</div>
              <span className={styles.platformName}>腾讯会议</span>
            </div>
            <div className={styles.platformItem}>
              <div className={styles.platformIcon}>📞</div>
              <span className={styles.platformName}>飞书会议</span>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.statsSection}>
        <div className={styles.statsContent}>
          <div className={styles.statItem}>
            <div className={styles.statNumber}>2</div>
            <div className={styles.statLabel}>录音通道</div>
          </div>
          <div className={styles.statItem}>
            <div className={styles.statNumber}>7</div>
            <div className={styles.statLabel}>内置场景模板</div>
          </div>
          <div className={styles.statItem}>
            <div className={styles.statNumber}>3</div>
            <div className={styles.statLabel}>任务入口</div>
          </div>
          <div className={styles.statItem}>
            <div className={styles.statNumber}>2</div>
            <div className={styles.statLabel}>支持的桌面系统</div>
          </div>
        </div>
      </section>

      <section className={styles.ctaSection}>
        <div className={styles.ctaContent}>
          <h2 className={styles.ctaTitle}>先从本地样例开始</h2>
          <p className={styles.ctaText}>
            无需登录和录音授权，试一次选段提问和复盘。
          </p>
          <div className={styles.ctaButtons}>
            <Link to="/download" className={styles.ctaPrimary}>
              下载客户端
            </Link>
            <Link to="/guide" className={styles.ctaSecondary}>
              查看详细图文教程
            </Link>
          </div>
        </div>
      </section>
    </Container>
  )
}
