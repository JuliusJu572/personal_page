import { useId } from 'react'

interface BrandMarkProps {
  size?: number
  className?: string
}

/**
 * Bespoke Lucencia optical-prism geometric SVG emblem.
 * Two interlocking crystalline light planes forming an architectural "L" prism
 * inside a precision obsidian-glass squircle — razor sharp at 20px through 64px.
 */
export function LucenciaBrandMark({ size = 28, className }: BrandMarkProps) {
  const uid = useId().replace(/:/g, '')
  const bgGrad = `luc-bg-${uid}`
  const rimGrad = `luc-rim-${uid}`
  const beamPrimary = `luc-beam1-${uid}`
  const beamSecondary = `luc-beam2-${uid}`
  const coreGlow = `luc-core-${uid}`

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgGrad} x1="4" y1="2" x2="32" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#161C2E" />
          <stop offset="55%" stopColor="#0D1220" />
          <stop offset="100%" stopColor="#090C14" />
        </linearGradient>
        <linearGradient id={rimGrad} x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.85" />
          <stop offset="48%" stopColor="#6366F1" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.65" />
        </linearGradient>
        <linearGradient id={beamPrimary} x1="10" y1="7" x2="18" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="58%" stopColor="#BAE6FD" />
          <stop offset="100%" stopColor="#4F7CFF" />
        </linearGradient>
        <linearGradient id={beamSecondary} x1="13" y1="22" x2="27" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#4F7CFF" />
        </linearGradient>
        <radialGradient id={coreGlow} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(23.5 12.5) rotate(90) scale(7)">
          <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#22D3EE" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#4F7CFF" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Obsidian glass squircle base */}
      <rect x="1.25" y="1.25" width="33.5" height="33.5" rx="9.5" fill={`url(#${bgGrad})`} stroke={`url(#${rimGrad})`} strokeWidth="1.25" />

      {/* Subtle top-left specular hairline */}
      <path d="M10.5 2.4H25.5" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="0.9" strokeLinecap="round" />

      {/* Ambient optical glow behind prism spark */}
      <circle cx="23.5" cy="12.5" r="6.5" fill={`url(#${coreGlow})`} />

      {/* Architectural vertical prism facet (L spine) */}
      <path
        d="M11.2 9.2C11.2 8.54 11.74 8 12.4 8H14.6C15.26 8 15.8 8.54 15.8 9.2V22.4L11.2 26.2V9.2Z"
        fill={`url(#${beamPrimary})`}
      />

      {/* Refracted horizontal light base (L foot) */}
      <path
        d="M11.2 26.2L15.8 22.4H24.6C25.26 22.4 25.8 22.94 25.8 23.6V25.5C25.8 26.16 25.26 26.7 24.6 26.7H12.2C11.58 26.7 11.2 26.52 11.2 26.2Z"
        fill={`url(#${beamSecondary})`}
      />

      {/* Luminous 4-point optical star / focus node */}
      <path
        d="M23.5 8.5L24.55 11.45L27.5 12.5L24.55 13.55L23.5 16.5L22.45 13.55L19.5 12.5L22.45 11.45L23.5 8.5Z"
        fill="#FFFFFF"
      />
    </svg>
  )
}

interface BrandLockupProps {
  size?: 'sm' | 'md'
}

export function LucenciaBrandLockup({ size = 'sm' }: BrandLockupProps) {
  const iconSize = size === 'md' ? 32 : 26
  const fontSize = size === 'md' ? '18px' : '15px'

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: size === 'md' ? '10px' : '8px',
        lineHeight: 1,
      }}
    >
      <LucenciaBrandMark size={iconSize} />
      <span
        style={{
          fontFamily: 'var(--font-family-display)',
          fontSize,
          fontWeight: 700,
          letterSpacing: '0.18em',
          background: 'linear-gradient(135deg, #FFFFFF 0%, #E2E8F0 52%, #7DD3FC 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
        }}
      >
        LUCENCIA
      </span>
    </span>
  )
}
