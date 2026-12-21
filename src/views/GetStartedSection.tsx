import { Link } from 'react-router-dom'
import styles from './getStartedSection.module.css'

const stats = [
  { value: '会议', label: '听取提问，回看原句' },
  { value: '演练', label: '准备资料，模拟追问' },
  { value: '学习', label: '整理笔记，制作卡片' },
  { value: '复盘', label: '确认待办，导出成果' },
]

export function GetStartedSection() {
  return (
    <section className={styles.section}>
      <div className={styles.bgGlow} />
      <div className={styles.inner}>
        <h2 className={styles.title}>立即开启 LUCENCIA 实时协作</h2>
        <p className={styles.subtitle}>Try it for Free</p>

        <p className={styles.desc}>
          注册即享免费体验额度，在会议讨论、学术答辩与日常学习中随时获得清晰的 AI 辅助。
        </p>

        <div className={styles.actions}>
          <Link to="/download" className={styles.primaryBtn}>
            立即免费下载
          </Link>
          <Link to="/guide" className={styles.secondaryBtn}>
            查看使用说明
          </Link>
        </div>

        <div className={styles.stats}>
          {stats.map((s) => (
            <div key={s.label} className={styles.statItem}>
              <span className={styles.statValue}>{s.value}</span>
              <span className={styles.statLabel}>{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
