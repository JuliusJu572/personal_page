import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchReleaseManifest, getReleaseAssetUrl } from './releases'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('release manifests', () => {
  it('normalizes the version and exposes only assets that exist', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        version: 'v5.3.0',
        changelog: '第一项\n\n第二项',
      }), { status: 200, headers: { 'content-type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(null, {
        status: 200,
        headers: { 'content-type': 'application/octet-stream' },
      }))
      .mockResolvedValueOnce(new Response('<!doctype html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      }))
    vi.stubGlobal('fetch', fetchMock)

    const release = await fetchReleaseManifest('/releases/latest.txt')

    expect(release).toEqual({
      version: '5.3.0',
      changelog: ['第一项', '第二项'],
      assets: { windows: true, mac: false },
    })
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/releases/5.3.0/Lucencia.Setup.exe', {
      method: 'HEAD',
      cache: 'no-store',
    })
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/releases/5.3.0/Lucencia.dmg', {
      method: 'HEAD',
      cache: 'no-store',
    })
  })

  it('presents release notes without duplicate headings or doubled bullets', async () => {
    vi.stubGlobal('fetch', async (url: string) => url.endsWith('txt')
      ? Response.json({ version: '6.1.0', changelog: '## Lucencia 6.1.0\n\n- 新功能\n• 修复\n## 安装与升级\n说明' })
      : new Response(null, { status: 404 }))
    const release = await fetchReleaseManifest('/releases/latest.txt')
    expect(release.changelog).toEqual(['新功能', '修复', '安装与升级', '说明'])
  })

  it('throws when the release manifest returns a non-OK status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('not found', { status: 404 })))
    await expect(fetchReleaseManifest('/releases/latest.txt')).rejects.toThrow('404')
  })

  it('builds stable versioned asset URLs and returns # for empty version', () => {
    expect(getReleaseAssetUrl({ version: '5.3.0' }, 'mac')).toBe('/releases/5.3.0/Lucencia.dmg')
    expect(getReleaseAssetUrl({ version: '5.3.0' }, 'windows')).toBe('/releases/5.3.0/Lucencia.Setup.exe')
    expect(getReleaseAssetUrl(null, 'mac')).toBe('#')
    expect(getReleaseAssetUrl({ version: '' }, 'windows')).toBe('#')
  })
})
