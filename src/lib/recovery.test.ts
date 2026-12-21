import { afterEach, describe, expect, it, vi } from 'vitest'
import { detectClientOs } from './os'
import { getAvailableReleases, getReleaseAssetUrl } from './releases'
import { watchOrder } from './payment'
import { resolveSafeRedirect, withRedirect } from './redirect'
import { recordEvent, setEventsEnabled } from './events'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  localStorage.clear()
})

describe('platform downloads', () => {
  it.each([
    ['Macintosh', 'MacIntel', 0, 'mac'], ['iPhone; CPU like Mac OS X', 'iPhone', 5, null],
    ['Macintosh', 'MacIntel', 5, null], ['Android', 'Linux', 4, null],
    ['Windows NT', 'Win32', 0, 'windows'], ['Linux', 'Linux', 0, null],
  ] as const)('chooses %s / %s / %i accurately', (userAgent, platform, maxTouchPoints, value) => {
    expect(detectClientOs({ userAgent, platform, maxTouchPoints } as Navigator)).toBe(value)
  })
  it('recommends the last complete Mac file if the latest has been truncated, independently of Windows', async () => {
    const request = vi.fn(async (url: string) => {
      if (url.endsWith('.json')) return Response.json({ version: '6.2.1', bytes: 120, previous: { version: '6.1.0', bytes: 120 } })
      return new Response(null, { headers: { 'content-length': url.endsWith('6.2.1/Lucencia.dmg') ? '37' : '120' } })
    })
    vi.stubGlobal('fetch', request)
    const { rows, preferred } = await getAvailableReleases('mac', new AbortController().signal)
    expect(preferred).toEqual({ mac: '6.1.0', windows: '6.2.1' })
    expect(rows[0].version).toBe('6.1.0')
    expect(rows[1].assets.mac).toBe(false)
    expect(getReleaseAssetUrl({ version: '../x' }, 'windows')).toBe('#')
  })
  it('keeps each checksum and byte count attached to its own platform when grouping one version', async () => {
    vi.stubGlobal('fetch', async (url: string) => {
      const mac = url.endsWith('mac.json') || url.endsWith('.dmg')
      const bytes = mac ? 125 : 154
      if (url.endsWith('.json')) return Response.json({ version: '6.1.0', bytes, sha256: (mac ? 'a' : 'f').repeat(64) })
      return new Response(null, { headers: { 'content-length': String(bytes) } })
    })
    for (const platform of ['mac', 'windows'] as const) {
      const { rows } = await getAvailableReleases(platform, new AbortController().signal)
      expect(rows).toHaveLength(1)
      expect(rows[0].files).toEqual({
        mac: { bytes: 125, sha256: 'a'.repeat(64) },
        windows: { bytes: 154, sha256: 'f'.repeat(64) },
      })
    }
  })

  it('rejects invalid checksums and incompatible architectures before checking availability', async () => {
    vi.stubGlobal('fetch', async (url: string) => {
      if (url.endsWith('.json')) return Response.json({
        version: '6.1.0', bytes: 120, ...(url.endsWith('mac.json') ? { arch: 'x64' } : { sha256: 'short' }),
        previous: { version: '6.0.4', bytes: 120 },
      })
      return new Response(null, { headers: { 'content-length': '120' } })
    })
    const { rows, preferred } = await getAvailableReleases(null, new AbortController().signal)
    expect(rows).toHaveLength(1)
    expect(preferred).toEqual({ mac: '6.0.4', windows: '6.0.4' })
  })

  it('rejects a truncated legacy DMG even on a successful HEAD response', async () => {
    vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
      if (url.endsWith('.txt')) return Response.json({ version: '6.0.3' })
      if (url.endsWith('.json')) return new Response(null, { status: 404 })
      if (options.method === 'HEAD') return new Response(null, { headers: { 'content-length': '1024' } })
      return new Response(url.endsWith('dmg') ? new Uint8Array(512) : 'MZ', {
        status: 206, headers: { 'content-range': 'bytes 0-1/1024' },
      })
    })
    const { preferred } = await getAvailableReleases('mac', new AbortController().signal)
    expect(preferred.mac).toBeUndefined()
    expect(preferred.windows).toBe('6.0.3')
  })
})

describe('payment receipts and redirects', () => {
  it('skips a status request when the view is immediately replaced', async () => {
    const fetch = vi.fn(async () => Response.json({ order: { status: 'paid' } }))
    const receive = vi.fn()
    vi.stubGlobal('fetch', fetch)
    watchOrder('1234', receive)()
    const cancel = watchOrder('1234', receive)
    await vi.waitFor(() => expect(receive).toHaveBeenCalledOnce())
    expect(fetch).toHaveBeenCalledOnce()
    cancel()
  })

  it('does not overlap requests, and ignores a late result after leaving', async () => {
    vi.useFakeTimers()
    let finish!: (response: Response) => void
    const pending = new Promise<Response>(resolve => { finish = resolve })
    const request = vi.fn(() => pending)
    vi.stubGlobal('fetch', request)
    const receive = vi.fn()
    const cancel = watchOrder('12345', receive)
    await vi.advanceTimersByTimeAsync(12000)
    expect(request).toHaveBeenCalledOnce()
    cancel()
    finish(Response.json({ order: { status: 'paid' } }))
    await vi.runAllTimersAsync()
    expect(receive).not.toHaveBeenCalled()
  })
  it.each([[401, 'login'], [404, 'missing'], [409, 'conflict'], [500, 'offline']] as const)('reports %i as %s', async (status, state) => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', async () => Response.json({ success: false }, { status }))
    const receive = vi.fn()
    watchOrder('12345', receive)
    await vi.runAllTimersAsync()
    expect(receive).toHaveBeenCalledOnce()
    expect(receive.mock.calls[0][0]).toBe(state)
  })
  it('ends polling as soon as a receipt is paid', async () => {
    vi.useFakeTimers()
    const request = vi.fn().mockResolvedValueOnce(Response.json({ order: { status: 'pending' } }))
      .mockResolvedValueOnce(Response.json({ order: { status: 'paid' } }))
    vi.stubGlobal('fetch', request)
    const receive = vi.fn()
    watchOrder('12345', receive)
    await vi.runAllTimersAsync()
    expect(receive.mock.calls.map(row => row[0])).toEqual(['pending', 'paid'])
  })
  it('retains the selected plan and blocks redirects out of the site', () => {
    const path = '/pricing?billing=one_time&plan=onetime-normal'
    expect(new URL(withRedirect('/register', path), location.href).searchParams.get('redirect')).toBe(path)
    for (const item of ['/\\outside.invalid', '/a/..//outside.invalid', '/login?redirect=/login', '/\t/outside.invalid']) {
      expect(resolveSafeRedirect(item)).toBe('/dashboard')
    }
  })
  it('reports only the selected type of activity after opt-in, separating demos', () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response())
    vi.stubGlobal('fetch', fetchMock)
    recordEvent('download', 'general')
    setEventsEnabled(true)
    recordEvent('reviewed', 'study', true)
    setEventsEnabled(false)
    recordEvent('card_saved', 'study')
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ id: expect.any(String), client: 'web', name: 'reviewed', task: 'study', example: true })
  })
})
