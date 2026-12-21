import { useLayoutEffect, useRef, type ReactNode } from 'react'
import styles from './modal.module.css'

export function Modal({ label, className, dismiss, children }: {
  label: string
  className: string
  dismiss: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const origin = document.activeElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    if (dialog.showModal) dialog.showModal()
    else dialog.setAttribute('open', '')
    dialog.querySelector<HTMLElement>('[data-initial-focus]')?.focus({ preventScroll: true })
    dialog.scrollTop = 0
    return () => {
      dialog.close?.()
      document.body.style.overflow = overflow
      if (origin instanceof HTMLElement) queueMicrotask(() => {
        if (origin.isConnected && !document.querySelector('dialog[open]')) origin.focus({ preventScroll: true })
      })
    }
  }, [])

  return (
    <dialog ref={ref} className={styles.modal + ' ' + className} role="dialog" aria-modal="true" aria-label={label}
      onCancel={event => { event.preventDefault(); dismiss() }}
      onClick={event => { if (event.target === event.currentTarget) dismiss() }}>
      {children}
    </dialog>
  )
}
