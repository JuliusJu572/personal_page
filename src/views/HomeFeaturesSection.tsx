import styles from './homeFeaturesSection.module.css'

const FEATURES = [
  {
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
      </svg>
    ),
    iconClass: styles.iconGlobe,
    title: '多语种实时语音转写',
    desc: '选择系统音或麦克风，也可同时开启两路。沿时间线回看发言，选中片段再追问。',
  },
  {
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
        <path d="M12 5v2m0 10v2M5 12h2m10 0h2" />
      </svg>
    ),
    iconClass: styles.iconEye,
    title: '智能屏幕视界与 OCR 解析',
    desc: 'PPT、数据图表、代码与公式一键局部框选识别。结合视觉大模型与高速 OCR 引擎，即时梳理屏幕上的复杂信息。',
  },
  {
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 1.98-3A2.5 2.5 0 0 1 9.5 2Z" />
        <path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-1.98-3A2.5 2.5 0 0 0 14.5 2Z" />
      </svg>
    ),
    iconClass: styles.iconBrain,
    title: '结合项目资料作答',
    desc: '选择需要参考的资料，核对匹配的原文和出处，再决定是否随问题一起发送。',
  },
]

export function HomeFeaturesSection() {
  return (
    <section className={styles.section}>
      <h2 className={styles.title}>核心功能</h2>
      <p className={styles.subtitle}>三大实时 AI 能力，为会议、答辩与学习提效</p>
      <div className={styles.grid}>
        {FEATURES.map((f, i) => (
          <div key={i} className={styles.featureCard}>
            <div className={[styles.iconWrap, f.iconClass].join(' ')}>
              <span className={styles.iconPulse} />
              {f.icon}
            </div>
            <div className={styles.featureContent}>
              <h3 className={styles.featureTitle}>{f.title}</h3>
              <p className={styles.featureDesc}>{f.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
