import { Outlet } from 'react-router-dom'
import { HomeNavbar } from './HomeNavbar'
import { HomeFooter } from './HomeFooter'
import styles from './appLayout.module.css'

export function AppLayout() {
  return (
    <div className={styles.shell}>
      <HomeNavbar />
      <main className={styles.main}>
        <Outlet />
      </main>
      <HomeFooter />
    </div>
  )
}
