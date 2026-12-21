export type ClientOs = 'mac' | 'windows'

export function detectClientOs(device = typeof navigator !== 'undefined' ? navigator : undefined): ClientOs | null {
  if (!device) return null
  const ua = [device.userAgent, device.platform].join(' ')
  if (/android|ipad|iphone|ipod|mobile/i.test(ua) || (/mac/i.test(ua) && device.maxTouchPoints > 1)) return null
  if (/mac os|macintosh|macintel/i.test(ua)) return 'mac'
  return /windows|win32|win64/i.test(ua) ? 'windows' : null
}
