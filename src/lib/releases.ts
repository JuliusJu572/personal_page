export const RELEASES_BASE = '/releases'
export const LATEST_RELEASE_URL = `${RELEASES_BASE}/latest.txt`
export const PREVIOUS_RELEASE_URL = `${RELEASES_BASE}/previous.txt`

export type ReleaseInfo = {
  version: string
  changelog: string[]
  assets: { windows: boolean; mac: boolean }
}

function normalizeChangelog(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter((item) => item.trim())
  if (typeof value === 'string') return value.split('\n').map((item) => item.trim()).filter(Boolean)
  return []
}

export async function fetchReleaseManifest(url: string): Promise<ReleaseInfo> {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error(`release manifest unavailable: ${response.status}`)
  const data = await response.json() as { version?: unknown; changelog?: unknown }
  const release = {
    version: String(data.version || '').replace(/^v/i, '').trim(),
    changelog: normalizeChangelog(data.changelog),
  }
  const [windows, mac] = await Promise.all([
    isAssetAvailable(getReleaseAssetUrl(release, 'windows')),
    isAssetAvailable(getReleaseAssetUrl(release, 'mac')),
  ])
  return { ...release, assets: { windows, mac } }
}

async function isAssetAvailable(url: string): Promise<boolean> {
  if (url === '#') return false
  try {
    const response = await fetch(url, { method: 'HEAD', cache: 'no-store' })
    const contentType = response.headers.get('content-type') || ''
    return response.ok && !contentType.toLowerCase().includes('text/html')
  } catch {
    return false
  }
}

export function getReleaseAssetUrl(release: Pick<ReleaseInfo, 'version'> | null, platform: 'windows' | 'mac'): string {
  if (!release?.version) return '#'
  const filename = platform === 'windows' ? 'Lucencia.Setup.exe' : 'Lucencia.dmg'
  return `${RELEASES_BASE}/${encodeURIComponent(release.version)}/${filename}`
}
