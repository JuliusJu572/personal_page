import { HomeNavbar } from '../ui/HomeNavbar'
import { HomeFooter } from '../ui/HomeFooter'
import { HeroSection } from './HeroSection'
import { DistortionWaveSection } from './DistortionWaveSection'
import { CopilotPreviewSection } from './CopilotPreviewSection'
import { HomeFeaturesSection } from './HomeFeaturesSection'
import { PrivacySecuritySection } from './PrivacySecuritySection'
import { GetStartedSection } from './GetStartedSection'
import styles from './homePage.module.css'

export function HomePage() {
  return (
    <div className={styles.homePage}>
      <HomeNavbar />
      <main>
        <HeroSection />
        <DistortionWaveSection />
        <CopilotPreviewSection />
        <HomeFeaturesSection />
        <PrivacySecuritySection />
        <GetStartedSection />
      </main>
      <HomeFooter />
    </div>
  )
}
