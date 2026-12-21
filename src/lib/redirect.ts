export function resolveSafeRedirect(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || raw.length > 2048) return '/dashboard'
  try {
    const parsed = new URL(raw, 'https://local.invalid')
    if (parsed.origin !== 'https://local.invalid' || parsed.pathname.startsWith('//')) return '/dashboard'
    if (['/login', '/register', '/forgot-password'].includes(parsed.pathname)) return '/dashboard'
    return parsed.pathname + parsed.search + parsed.hash
  } catch {
    return '/dashboard'
  }
}

export function withRedirect(path: string, target: string | null) {
  if (!target) return path
  const params = new URLSearchParams({ redirect: resolveSafeRedirect(target) })
  return path + '?' + params.toString()
}
