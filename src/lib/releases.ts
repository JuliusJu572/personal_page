export const RELEASES_BASE = '/releases'
export const LATEST_RELEASE_URL = `${RELEASES_BASE}/latest.txt`
export const PREVIOUS_RELEASE_URL = `${RELEASES_BASE}/previous.txt`

type Platform = 'mac' | 'windows'
type FileMetadata = { bytes: number; sha256?: string }

export type ReleaseInfo = {
  version: string
  changelog: string[]
  assets: Record<Platform, boolean>
  files?: Partial<Record<Platform, FileMetadata>>
}

function normalizeChangelog(value: unknown): string[] {
  const lines = Array.isArray(value) ? value.map(String) : typeof value === 'string' ? value.split('\n') : []
  return lines.map(item => item.trim())
    .filter(item => item && !/^#{1,6}\s+Lucencia\s+v?\d+\.\d+\.\d+$/i.test(item))
    .map(item => item.replace(/^(?:#{1,6}|[•*-])\s+/, ''))
}

const validVersion = (value: string) => /^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/i.test(value)

export async function fetchReleaseManifest(url: string, signal?: AbortSignal): Promise<ReleaseInfo> {
  const response = await fetch(url, { cache: 'no-store', signal })
  if (!response.ok) throw new Error(`release manifest unavailable: ${response.status}`)
  const data = await response.json() as { version?: unknown; changelog?: unknown }
  const release = {
    version: String(data.version || '').replace(/^v/i, '').trim(),
    changelog: normalizeChangelog(data.changelog),
  }
  if (!validVersion(release.version)) throw new Error('无效版本号')
  const [windows, mac] = await Promise.all([
    isAssetAvailable(getReleaseAssetUrl(release, 'windows'), signal),
    isAssetAvailable(getReleaseAssetUrl(release, 'mac'), signal),
  ])
  return { ...release, assets: { windows, mac } }
}

async function isAssetAvailable(url: string, signal?: AbortSignal, expectedBytes?: number): Promise<boolean> {
  if (url === '#') return false
  try {
    const response = await fetch(url, { method: 'HEAD', cache: 'no-store', ...(signal ? { signal } : {}) })
    const contentType = response.headers.get('content-type') || ''
    const size = response.headers.get('content-length')
    if (!response.ok || contentType.toLowerCase().includes('text/html') || size === '0') return false
    if (expectedBytes !== undefined) return Number.isSafeInteger(expectedBytes) && expectedBytes > 0 && Number(size) === expectedBytes
    if (!size) return !signal
    // Older releases have no recorded length. A partial upload can still answer HEAD with 200.
    const dmg = url.endsWith('.dmg')
    const partial = await fetch(url, {
      headers: { Range: dmg ? 'bytes=-512' : 'bytes=0-1' }, signal, cache: 'no-store',
    })
    if (partial.status !== 206 || !partial.headers.get('content-range')?.endsWith('/' + size)) {
      await partial.body?.cancel()
      return false
    }
    const bytes = new Uint8Array(await partial.arrayBuffer())
    return dmg ? bytes.length === 512 && String.fromCharCode(...bytes.slice(0, 4)) === 'koly'
      : bytes.length === 2 && String.fromCharCode(...bytes) === 'MZ'
  } catch {
    return false
  }
}

export function getReleaseAssetUrl(release: Pick<ReleaseInfo, 'version'> | null, platform: 'windows' | 'mac'): string {
  if (!release?.version || !validVersion(release.version)) return '#'
  const filename = platform === 'windows' ? 'Lucencia.Setup.exe' : 'Lucencia.dmg'
  return `${RELEASES_BASE}/${encodeURIComponent(release.version)}/${filename}`
}

type Asset = { version?: unknown; changelog?: unknown; bytes?: number; sha256?: unknown; arch?: unknown }
type Manifest = Asset & { previous?: Asset }

// Each platform can roll forward or back independently. Never infer an asset from the other OS.
async function readPlatform(platform: Platform, signal: AbortSignal) {
  const res = await fetch(`${RELEASES_BASE}/${platform}.json`, { cache: 'no-store', signal })
  if (!res.ok) throw new Error('平台清单暂不可用')
  const manifest = await res.json() as Manifest
  if (!validVersion(String(manifest.version))) throw new Error('无效版本号')
  const rows = await Promise.all([manifest, manifest.previous].map(async (item): Promise<ReleaseInfo | null> => {
    const version = String(item?.version || '')
    if (!item || !validVersion(version)) return null
    const { sha256, arch, bytes } = item
    if (arch !== undefined && arch !== (platform === 'mac' ? 'arm64' : 'x64')) return null
    if (sha256 !== undefined && (typeof sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(sha256) || !bytes)) return null
    if (!await isAssetAvailable(getReleaseAssetUrl({ version }, platform), signal, bytes)) return null
    return {
      version, changelog: normalizeChangelog(item.changelog),
      assets: { mac: platform === 'mac', windows: platform === 'windows' },
      files: bytes ? { [platform]: { bytes, sha256 } } : undefined,
    }
  }))
  return rows.filter((row): row is ReleaseInfo => !!row)
}

export async function getAvailableReleases(os: Platform | null, signal: AbortSignal) {
  let legacy: Promise<(ReleaseInfo | null)[]> | undefined
  async function forPlatform(platform: Platform) {
    try {
      return await readPlatform(platform, signal)
    } catch {
      if (signal.aborted) return []
      legacy ??= Promise.all([LATEST_RELEASE_URL, PREVIOUS_RELEASE_URL].map(url =>
        fetchReleaseManifest(url, signal).catch(() => null)))
      return (await legacy).filter((item): item is ReleaseInfo => !!item?.assets[platform])
    }
  }
  const [mac, windows] = await Promise.all([forPlatform('mac'), forPlatform('windows')])
  const preferred = { mac: mac[0]?.version, windows: windows[0]?.version }
  const grouped = new Map<string, ReleaseInfo>()
  for (const platform of (os === 'mac' ? ['mac', 'windows'] : ['windows', 'mac']) as Platform[]) {
    for (const item of platform === 'mac' ? mac : windows) {
      const group = grouped.get(item.version) ?? { ...item, assets: { mac: false, windows: false } }
      group.assets[platform] = true
      const file = item.files?.[platform]
      if (file) group.files = { ...group.files, [platform]: file }
      grouped.set(item.version, group)
    }
  }
  const rows = [...grouped.values()].sort((a, b) => {
    const rank = (r: ReleaseInfo) => (os && r.version === preferred[os]) ? 0 : Object.values(preferred).includes(r.version) ? 1 : 2
    return rank(a) - rank(b)
  })
  return { rows, preferred }
}
