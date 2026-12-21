/**
 * Post-build prerender script
 * Generates static HTML for public routes so search engines can index content
 * without executing JavaScript.
 *
 * Usage: node scripts/prerender.mjs
 * Requires: puppeteer (devDependency)
 */

import { launch } from 'puppeteer'
import assert from 'node:assert/strict'
import { publicData } from './public-data.mjs'
import { createServer } from 'http'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DIST = join(__dirname, '..', 'dist')

// Public routes that search engines should index (excludes auth-gated routes like /knowledge-cards, /dashboard)
const ROUTES = [
  '/',
  '/lucencia',
  '/features',
  '/pricing',
  '/download',
  '/guide',
  '/brand-story',
  '/terms',
  '/privacy',
  '/register',
  '/login',
]

// Minimal static file server for the dist folder
function startServer({ pricing, releases, lengths }) {
  const mime = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
    '.ico': 'image/x-icon',
  }
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0]
      const json = (body, code = 200) => {
        res.writeHead(code, { 'content-type': 'application/json' })
        res.end(JSON.stringify(body))
      }
      if (reqPath === '/auth/me') return json({ success: false }, 401)
      if (reqPath === '/api/pricing') return json(pricing)
      if (reqPath === '/releases/mac.json') return json(releases.mac)
      if (reqPath === '/releases/windows.json') return json(releases.windows)
      if (req.method === 'HEAD' && lengths.has(reqPath)) {
        res.writeHead(200, { 'Content-Length': lengths.get(reqPath), 'Content-Type': 'application/octet-stream' })
        return res.end()
      }
      if (reqPath.startsWith('/api/') || reqPath.startsWith('/releases/')) return json({}, 404)
      let filePath = join(DIST, reqPath === '/' ? 'index.html' : reqPath)
      if (!filePath.startsWith(DIST + '/')) return json({}, 403)
      if (!existsSync(filePath)) filePath = join(DIST, 'index.html')
      const ext = '.' + filePath.split('.').pop()
      try {
        const data = readFileSync(filePath)
        res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' })
        res.end(data)
      } catch {
        res.writeHead(404)
        res.end()
      }
    })
    server.listen(0, '127.0.0.1', () => resolve(server))
  })
}

async function prerender() {
  const live = process.env.PRERENDER_LIVE === '1'
  const data = await publicData(live)
  console.log(live ? 'Verified live public catalog and installers' : 'Using offline build snapshots')
  const server = await startServer(data)
  let browser
  const pages = []
  try {
    browser = await launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
      ...(process.platform === 'darwin' && !process.env.PUPPETEER_EXECUTABLE_PATH &&
        existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') ? { channel: 'chrome' } : {}),
    })
    const origin = 'http://127.0.0.1:' + server.address().port
    for (const route of ROUTES) {
      const page = await browser.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      try {
        const response = await page.goto(origin + route, { waitUntil: 'networkidle0', timeout: 30000 })
        assert(response.ok(), 'HTTP ' + response.status())
        const text = await page.$eval('#root', node => node.innerText)
        assert(text.length > 30 && !/暂时无法拉取安装包|正在获取可用版本|获取定价信息失败/.test(text), 'Empty or failed page')
        if (route === '/pricing') {
          const ids = await page.$$eval('[data-plan-id]', nodes => nodes.map(node => node.dataset.planId))
          assert.deepEqual(ids.sort(), data.pricing.subscriptionPlans.map(p => p.id).sort(), 'Missing pricing cards')
        }
        if (route === '/' || route === '/download' || route === '/lucencia') {
          const links = await page.$$eval('a[href^="/releases/"]', nodes => nodes.map(node => node.getAttribute('href')))
          const hashes = await page.$$eval('code[data-sha-platform]', nodes =>
            nodes.map(node => [node.dataset.shaPlatform, node.textContent]))
          for (const [key, name] of [['mac', 'Lucencia.dmg'], ['windows', 'Lucencia.Setup.exe']]) {
            assert(links.includes('/releases/' + data.releases[key].version + '/' + name), 'Missing download for ' + key)
            const { sha256 } = data.releases[key]
            if (route === '/download' && sha256) {
              assert(hashes.some(([os, hash]) => os === key && hash === sha256), 'Missing SHA-256 for ' + key)
            }
          }
        }
        assert.deepEqual(errors, [], 'Uncaught errors ' + errors.join(' / '))
        const snapshot = await page.content()
        for (const width of [320, 375, 390, 768, 1366]) {
          await page.setViewport({ width, height: 844 })
          const measurement = await page.evaluate(async () => {
            await document.fonts.ready
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
            const title = document.querySelector('header h1')
            const installer = document.querySelector('a[href^="/releases/"]')
            return {
              titleHeight: title?.getBoundingClientRect().height,
              lineHeight: title && parseFloat(getComputedStyle(title).lineHeight),
              firstDownloadBottom: installer?.getBoundingClientRect().bottom,
              overflow: document.documentElement.scrollWidth - window.innerWidth,
              columns: new Set([...document.querySelectorAll('[data-plan-id]')].map(node =>
                Math.round(node.getBoundingClientRect().left))).size,
            }
          })
          assert(measurement.overflow <= 1, `Horizontal overflow of ${measurement.overflow}px at ${width}px`)
          if (route === '/download') {
            assert(measurement.titleHeight <= measurement.lineHeight + 1, `Title wraps at ${width}px`)
            assert(measurement.firstDownloadBottom <= 600, `First installer is below the fold at ${width}px`)
          }
          if (route === '/pricing' && width <= 390) assert.equal(measurement.columns, 1, 'Expected one pricing column')
        }
        assert.deepEqual(errors, [], 'Resize errors ' + errors.join(' / '))
        pages.push([route, snapshot])
        console.log('Verified', route)
      } catch (error) {
        throw new Error(route + ' failed: ' + error.message)
      } finally {
        await page.close()
      }
    }
    for (const [route, content] of pages) {
      const dir = join(DIST, route)
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, 'index.html'), content)
    }
    console.log('Rendered ' + pages.length + ' static routes')
  } finally {
    server.close()
    await browser?.close()
  }
}

await prerender()
