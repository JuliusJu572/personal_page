import styles from './distortionWaveSection.module.css'

export function DistortionWaveSection() {
  return (
    <section className={styles.section} aria-hidden="true">
      <div className={styles.auroraWrap}>
        <div className={styles.auroraBandPrimary} />
        <div className={styles.auroraBandSecondary} />
        <div className={styles.gridOverlay} />
        <div className={styles.horizonLine} />
      </div>
      <div className={styles.overlayText}>LUCENCIA</div>
    </section>
  )
}
