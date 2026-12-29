import { createRequire } from 'node:module'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { chromium } from 'playwright-core'

const require = createRequire(import.meta.url)
const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')

const BASE = process.env.E2E_BASE || 'http://127.0.0.1:4179'
const E2E_CHROME = process.env.E2E_CHROME

function findChrome() {
  if (E2E_CHROME) return E2E_CHROME
  const cache = path.join(os.homedir(), '.cache', 'ms-playwright')
  try {
    for (const entry of fs.readdirSync(cache)) {
      if (!entry.startsWith('chromium-')) continue
      const candidate = path.join(cache, entry, 'chrome-linux64', 'chrome')
      if (fs.existsSync(candidate)) return candidate
    }
  } catch {
    // fall through to the error below
  }
  return undefined
}

const checks = []
function check(name, ok, detail = '') {
  checks.push({ name, ok: Boolean(ok), detail: String(detail).slice(0, 260) })
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + String(detail).slice(0, 180) : ''}`)
}

const executablePath = findChrome()
if (!executablePath) {
  console.error('Set E2E_CHROME to a Chromium/Chrome executable path.')
  process.exit(1)
}

async function runAxe(page) {
  await page.evaluate(axeSource)
  return page.evaluate(async () => {
    const result = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } })
    return result.violations.map((violation) => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.length }))
  })
}

async function magicLink(email) {
  const url = process.env.E2E_SUPABASE_URL
  const key = process.env.E2E_SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  const response = await fetch(`${url}/auth/v1/admin/generate_link`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'magiclink', email, redirect_to: BASE + '/' }),
  })
  const data = await response.json()
  return data.action_link ?? null
}

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
})

// Desktop public flows
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-EG' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })

  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await page.waitForSelector('h1')
  check('desktop home renders', (await page.locator('h1').innerText()).length > 3)
  const violations = await runAxe(page)
  check('desktop home axe', violations.length === 0, JSON.stringify(violations))

  const search = page.locator('input[aria-label="بحث في المكتبة"]')
  await search.fill('الرحيق')
  await search.press('Enter')
  await page.waitForURL(/\/explore/)
  await page.waitForTimeout(600)
  check('search syncs query', (await page.locator('input[type="search"]').inputValue()) === 'الرحيق')
  check('explore result count', (await page.getByText(/\d+ كتب|\d+ كتابًا|كتاب واحد|كتابان/).count()) > 0)
  const exploreViolations = await runAxe(page)
  check('explore axe', exploreViolations.length === 0, JSON.stringify(exploreViolations))

  await page.goto(BASE + '/books/al-raheeq-al-makhtoom', { waitUntil: 'networkidle' })
  await page.waitForSelector('h1')
  check('book page renders', (await page.locator('h1').innerText()).includes('الرحيق المختوم'))
  check('book download control present', (await page.getByRole('button', { name: /تنزيل بدون نت|متاح بدون نت/ }).count()) > 0)
  const bookViolations = await runAxe(page)
  check('book axe', bookViolations.length === 0, JSON.stringify(bookViolations))

  await page.goto(BASE + '/albums/asdaa-picks', { waitUntil: 'networkidle' })
  await page.waitForSelector('h1')
  check('album page renders', (await page.locator('h1').innerText()).includes('مختارات أصداء'))
  check('desktop console clean', errors.length === 0, errors.slice(0, 3).join(' | '))
  await context.close()
}

// Mobile pager + gestures + accessibility
{
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    screen: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ar-EG',
  })
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)

  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-mobile-tabs-pager]')
  check('mobile pager has 4 real slides', (await page.locator('[data-tab-slide]').count()) === 4)
  check('mobile viewport locked', await page.evaluate(() => document.documentElement.scrollHeight === innerHeight && document.documentElement.scrollWidth === innerWidth))
  const mobileViolations = await runAxe(page)
  check('mobile home axe', mobileViolations.length === 0, JSON.stringify(mobileViolations))

  await page.locator('nav[aria-label="التنقل"] a[href="/explore"]').tap()
  await page.waitForURL(/\/explore/)
  await page.waitForFunction(() => Math.round(document.querySelectorAll('[data-tab-slide]')[1]?.getBoundingClientRect().left ?? -1) === 0, null, { timeout: 4000 }).catch(() => {})
  check('bottom nav switches tab', new URL(page.url()).pathname === '/explore')

  await page.locator('nav[aria-label="التنقل"] a[href="/"]').tap()
  await page.waitForTimeout(700)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 90, y: 150, id: 1 }] })
  for (let i = 1; i <= 6; i++) {
    await new Promise((resolve) => setTimeout(resolve, 16))
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(90 + (190 * i) / 6), y: 154, id: 1 }] })
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.waitForTimeout(900)
  check('real touch swipe changes tab', new URL(page.url()).pathname === '/explore', page.url())
  await context.close()
}

// Optional authenticated playback flow
const link = await magicLink(process.env.E2E_USER_EMAIL || 'listener@audiobooks-demo.com')
if (!link) {
  console.log('SKIP authenticated flow (set E2E_SUPABASE_URL + E2E_SUPABASE_SERVICE_ROLE_KEY)')
} else {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'ar-EG',
  })
  const page = await context.newPage()
  await page.goto(link, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('text=تسجيل الخروج', { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(1200)
  check('magic link login', (await page.getByText('تسجيل الخروج').count()) > 0)
  await page.goto(BASE + '/books/al-raheeq-al-makhtoom', { waitUntil: 'networkidle' })
  await page.waitForSelector('h1')
  await page.getByRole('button', { name: /ابدأ الاستماع|أكمل/ }).first().click()
  await page.waitForTimeout(3500)
  const audio = await page.evaluate(() => {
    const element = document.querySelector('audio')
    return element ? { readyState: element.readyState, paused: element.paused, currentTime: element.currentTime } : null
  })
  check('audio plays in real browser', Boolean(audio && audio.readyState >= 2 && !audio.paused && audio.currentTime > 0.5), JSON.stringify(audio))
  check('mini player appears', (await page.locator('[aria-label="المشغل المصغر"]').count()) > 0)
  await context.close()
}

await browser.close()
const failed = checks.filter((item) => !item.ok)
console.log(`\nE2E SUMMARY: ${checks.length - failed.length}/${checks.length} passed; ${failed.length} failed`)
process.exitCode = failed.length ? 1 : 0
