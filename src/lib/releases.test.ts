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

  it('builds a stable versioned asset URL', () => {
    expect(getReleaseAssetUrl({ version: '5.3.0' }, 'mac'))
      .toBe('/releases/5.3.0/Lucencia.dmg')
  })
})
