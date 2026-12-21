import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const origin = 'https://lucencia.daedalustech.cn'
const snapshot = name => JSON.parse(readFileSync(new URL('./snapshots/' + name + '.json', import.meta.url)))
const formats = { mac: 'Lucencia.dmg', windows: 'Lucencia.Setup.exe' }
const version = value => /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(value)
const pathOf = (platform, item) => '/releases/' + item.version + '/' + formats[platform]

async function get(path, options = {}) {
  let failure
  for (let i = 0; i < 3; i++) {
    try {
      const response = await fetch(origin + path, { ...options, redirect: 'error', signal: AbortSignal.timeout(12000) })
      if (response.status < 500) return response
      await response.body?.cancel()
      failure = new Error(path + ' returned ' + response.status)
    } catch (error) {
      failure = error
    }
  }
  throw failure
}

async function readJson(path, optional = false) {
  const response = await get(path)
  if (optional && (response.status === 404 || response.headers.get('content-type')?.includes('text/html'))) return null
  assert(response.ok, 'Missing publication ' + path)
  return response.json()
}

async function verified(platform, item) {
  assert(version(item?.version), 'Invalid ' + platform + ' version')
  const path = pathOf(platform, item)
  const dmg = platform === 'mac'
  const probe = await get(path, { headers: { Range: dmg ? 'bytes=-512' : 'bytes=0-1' } })
  const length = Number(probe.headers.get('content-range')?.split('/').pop())
  if (probe.status !== 206 || !length || probe.headers.get('content-type')?.includes('text/html')) {
    await probe.body?.cancel()
    throw new Error('Missing or invalid asset ' + path)
  }
  assert(item.bytes === undefined || item.bytes === length, 'Asset size mismatch ' + path)
  if (item.sha256 !== undefined) {
    assert(typeof item.sha256 === 'string' && /^[0-9a-f]{64}$/i.test(item.sha256), 'Invalid SHA-256 ' + path)
  }
  assert(!item.arch || item.arch === (dmg ? 'arm64' : 'x64'), 'Unexpected architecture ' + path)
  const bytes = Buffer.from(await probe.arrayBuffer())
  assert(dmg ? bytes.length === 512 && bytes.subarray(0, 4).toString() === 'koly' : bytes.toString() === 'MZ', 'Invalid asset ' + path)
  return { version: item.version, changelog: item.changelog, bytes: length, sha256: item.sha256, arch: item.arch }
}

async function platformData(platform) {
  const manifest = await readJson('/releases/' + platform + '.json', true)
  const latest = manifest ?? await readJson('/releases/latest.txt')
  const current = await verified(platform, latest)
  const previous = manifest ? manifest.previous : await readJson('/releases/previous.txt', true)
  if (previous && previous.version !== current.version) {
    try {
      current.previous = await verified(platform, previous)
    } catch (error) {
      if (manifest) throw error
      console.warn('Omitting unavailable legacy fallback', platform, previous.version)
    }
  }
  return current
}

export async function publicData(live) {
  const pricing = live ? await readJson('/api/pricing') : snapshot('pricing')
  assert(pricing.success && pricing.subscriptionPlans?.length === 4 && pricing.onetimePlans?.length === 3, 'Incomplete public catalog')
  const all = [...pricing.subscriptionPlans, ...pricing.onetimePlans]
  assert(new Set(all.map(p => p.id)).size === all.length, 'Duplicate plan')
  for (const plan of all) {
    assert(plan.id && plan.models?.length && Number.isFinite(+plan.price) && +plan.price >= 0, 'Invalid plan ' + plan.id)
  }
  const releases = live ? Object.fromEntries(await Promise.all(Object.keys(formats).map(async key => [key, await platformData(key)]))) : snapshot('releases')
  const lengths = new Map()
  for (const platform of Object.keys(formats)) {
    const item = releases[platform]
    assert(version(item?.version) && item.bytes > 0, 'Missing ' + platform + ' build')
    for (const file of [item, item.previous].filter(Boolean)) lengths.set(pathOf(platform, file), file.bytes)
  }
  return { pricing, releases, lengths }
}
