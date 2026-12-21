import { LucenciaBrandMark } from '../ui/LucenciaBrandMark'
import styles from './lucenciaLogoText.module.css'

export function LucenciaLogoText() {
  return (
    <div className={styles.wrapper}>
      <div className={styles.ambientGlow} aria-hidden="true" />
      <div className={styles.lockup}>
        <div className={styles.markFrame}>
          <LucenciaBrandMark size={52} className={styles.markSvg} />
        </div>
        <span className={styles.wordmark} aria-label="LUCENCIA">
          LUCENCIA
        </span>
      </div>
      <div className={styles.accentBar} aria-hidden="true">
        <span className={styles.accentLine} />
        <span className={styles.accentLabel}>OPTICAL-GRADE REAL-TIME AI COPILOT</span>
        <span className={styles.accentLine} />
      </div>
    </div>
  )
}
