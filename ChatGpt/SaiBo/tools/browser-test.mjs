import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { mkdir } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const standalone = process.argv.includes('--portable')
const all = process.argv.includes('--full')
const online = process.argv.includes('--online')
const url = online
  ? 'https://sagihello.github.io/AICreate/ChatGpt/SaiBo/'
  : new URL(standalone ? '.artifacts/Neon-Apex.html' : 'index.html', root).href
const folder = new URL('.artifacts/checks/', root)
await mkdir(folder, { recursive: true })
const args = ['--disable-background-networking', '--enable-unsafe-swiftshader']
const browser = await chromium.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH, headless: true, args }
    : { channel: 'chrome', headless: true, args }
)
const errors = []
async function open(touch = false) {
  const p = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1366, height: 768 },
    hasTouch: touch,
    isMobile: touch,
  })
  p.setDefaultTimeout(18000)
  p.on('pageerror', (err) => errors.push(err.message))
  p.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 330))
  })
  p.on('request', (req) => {
    if (!/^(file:|data:|blob:)/.test(req.url()) && !(online && req.url().startsWith(url)))
      errors.push('external request ' + req.url().slice(0, 90))
  })
  p.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.status() + ' ' + res.url().slice(0, 90))
  })
  const page = await p.goto(url, { timeout: 60000 })
  if (online) assert.equal(page.status(), 200)
  await p.evaluate(() => document.fonts.ready)
  const act = (action, n) => {
    const selector =
      'button[data-action="' +
      action +
      '"]' +
      (n === undefined ? '' : '[data-value="' + n + '"]') +
      ':visible'
    return p.locator(selector).first()[touch ? 'tap' : 'click']()
  }
  const shot = async (name) => {
    await p.waitForTimeout(235)
    await p.screenshot({ path: fileURLToPath(new URL(name + '.png', folder)) })
  }
  const check = async (id, cond = true) => assert.equal(await p.locator(id).isVisible(), cond, id)
  const beforeRace = async () => {
    await act('start')
    await p.waitForSelector('#drive:visible')
    await p.waitForFunction(() => Number(document.querySelector('#speed').textContent) > 36)
  }
  return { p, act, shot, check, beforeRace }
}
// Use a separate, disposable context. No test ever opens a player's browser profile.
async function checkSettings() {
  const { p, act, check, shot } = await open(true)
  const checked = (name) =>
    p.locator('[data-action="toggle"][data-value="' + name + '"]').getAttribute('aria-checked')
  await act('settings')
  assert.equal(await checked('automatic'), 'true')
  await act('toggle', 'automatic')
  await act('toggle', 'touch')
  await act('toggle', 'touch')
  assert.equal(await checked('automatic'), 'false')
  const android = p.locator('.android-link')
  assert.equal(await android.getAttribute('href'), urlForAndroid)
  assert.equal(await android.getAttribute('target'), '_blank')
  await act('records')
  assert.equal(await p.locator('[data-action=askClear]:disabled').count(), 8)
  await p.evaluate(() => {
    const key = 'neon-apex:v1',
      cfg = JSON.parse(localStorage.getItem(key))
    for (let t = 0; t < 7; t++) {
      for (let j = 0; j < 7; j++) cfg.records[t + '-' + j] = { time: 90 + t, rank: 1, car: 1 }
      localStorage.setItem(
        'neon-apex:ghost:v1:' + t,
        JSON.stringify({ car: 1, time: 90 + t, paint: 1, trace: [0, 0, 0, 0, 80, 0, 0, 0] })
      )
    }
    cfg.colors[1] = 6
    localStorage.setItem(key, JSON.stringify(cfg))
    localStorage.setItem('unrelated', 'keep')
  })
  const snapshot = () =>
    p.evaluate(() => ({
      profile: JSON.parse(localStorage.getItem('neon-apex:v1')),
      ghosts: Array.from({ length: 7 }, (_, i) => localStorage.getItem('neon-apex:ghost:v1:' + i)),
      other: localStorage.getItem('unrelated'),
    }))
  const before = await snapshot()
  await p.reload()
  await act('settings')
  assert.equal(await checked('touch'), 'true')
  assert.equal(await checked('automatic'), 'false')
  await shot('settings-manual')
  await act('records')
  await shot('record-manager')
  await act('askClear', 4)
  await check('.confirmClear')
  assert.match(await p.textContent('#clear-details'), /绯樱回廊.*7 项最佳成绩.*1 份影子车/)
  assert.equal(await p.evaluate(() => document.activeElement.textContent), '取消')
  assert.equal(await p.locator('[data-action="confirmClear"]').isDisabled(), true)
  await p.keyboard.press('Enter')
  await check('#modal.records')
  assert.deepEqual(await snapshot(), before)
  await act('askClear', 'all')
  assert.match(await p.textContent('#clear-details'), /49 项最佳成绩.*7 份影子车/)
  await p.keyboard.press('Escape')
  await check('#modal.records')
  assert.deepEqual(await snapshot(), before)
  await act('askClear', 4)
  await act('confirmClear')
  const one = structuredClone(before)
  one.ghosts[4] = null
  for (let j = 0; j < 7; j++) delete one.profile.records['4-' + j]
  assert.deepEqual(await snapshot(), one)
  await act('askClear', 'all')
  await act('confirmClear')
  await p.reload()
  assert.deepEqual(await snapshot(), {
    profile: { ...before.profile, records: {} },
    ghosts: Array(7).fill(null),
    other: 'keep',
  })
  await p.close()
  console.log('Touch choice, Android link, cancellation, per-course and all-record resets passed')
}
const urlForAndroid = 'https://sagihello.github.io/AICreate/ChatGpt/SaiBo/android/'
try {
  await checkSettings()
  const { p, act, shot, check, beforeRace } = await open()
  await shot('home')
  await act('guide')
  await check('#modal.guide')
  assert.equal(await p.locator('.guide-items>div').count(), 5)
  assert.match(await p.textContent('.guide-items'), /按 E/)
  assert.match(await p.textContent('.controls-table'), /释放道具/)
  await p.keyboard.press('Escape')
  await act('settings')
  await act('quality', 1)
  await act('toggle', 'automatic')
  await act('close')
  await act('garage')
  await p.waitForSelector('#garage:visible')
  await act('nextCar')
  await act('paint', 1)
  assert.deepEqual(await p.locator('#car-stats strong').allTextContents(), ['+22', '−11', '−16'])
  await p.locator('#rotate-area').hover()
  await p.mouse.down()
  await p.mouse.move(880, 400, { steps: 5 })
  await p.mouse.up()
  await shot('garage')
  await act('inspect')
  await check('#inspector')
  await check('#inspector [data-action=drive]')
  await shot('front')
  await act('inspectAngle', 2)
  await shot('rear')
  await act('inspectAngle', 3)
  await p.mouse.wheel(0, -98)
  await shot('wheel')
  await act('returnGarage')
  await check('#inspector', false)
  await act('drive')
  assert.equal(await p.textContent('#equipped'), '星隼 · 离子青')

  // A held key must not spend the first pickup, even on keyboard auto-repeat.
  // Expose only actual UI state to this test, so it runs on production too.
  await beforeRace()
  const slot = p.locator('#use-item')
  assert.ok(await slot.isDisabled())
  await p.keyboard.down('e')
  await p.waitForSelector('#use-item[data-item=rocket]:enabled')
  await p.keyboard.down('e')
  await p.keyboard.up('e')
  await p.waitForTimeout(460)
  assert.equal(await slot.getAttribute('data-item'), 'rocket')
  assert.equal(await p.textContent('#item-key'), 'E')
  await shot('stored-rocket')
  const instrument = await p
    .locator('.digits')
    .evaluate((el) => [el.textContent, el.getAttribute('aria-label')])
  assert.match(instrument[0], /\d \d{3} KM\/H/)
  assert.match(instrument[1], /^\d 挡，时速 \d+ 公里$/)
  await p.keyboard.press('r')
  await p.waitForTimeout(180)
  assert.equal(await slot.getAttribute('data-item'), 'rocket')
  await check('#restart-hold', false)
  await p.keyboard.down('r')
  await p.waitForSelector('#restart-hold:visible')
  await p.keyboard.up('r')
  await check('#restart-hold', false)
  await p.keyboard.down('r')
  await p.waitForSelector('#restart-hold:visible')
  await p.keyboard.press('Escape')
  await check('#modal.pause')
  await check('#restart-hold', false)
  await p.keyboard.up('r')
  await p.keyboard.press('r')
  await check('#modal.pause')
  await p.waitForTimeout(990)
  assert.equal(await slot.getAttribute('data-item'), 'rocket')
  console.log('R tap, cancel, and pause preserve the race and inventory')
  await p.keyboard.press('e')
  assert.equal(await slot.getAttribute('data-item'), 'rocket')
  await act('resume')
  await p.keyboard.press('e')
  assert.equal(await slot.getAttribute('data-item'), '')
  assert.ok(await slot.isDisabled())
  await shot('released-rocket')
  await act('pause')
  await act('home')
  console.log('Keyboard held through pickup, repeat suppression, pause and E release passed')
  await act('events')
  assert.equal(await p.locator('button.track-card').count(), 7)
  const recordLabel = async (name) => {
    const cards = await p.locator('.track-card .best').allTextContents()
    assert.equal(cards.length, 7)
    assert.ok(
      cards.every((s) => s.startsWith(name + '最佳')),
      cards.join(', ')
    )
  }
  await recordLabel('标准')
  assert.equal(await p.locator('[data-action="mode"][aria-pressed=true]').getAttribute('data-value'), '2')
  await act('track', 1)
  await act('difficulty', 2)
  await recordLabel('专家')
  await act('acceptRace')
  await beforeRace()
  await p.keyboard.down('Shift')
  await shot('port')
  await p.keyboard.up('Shift')
  await p.keyboard.down('Space')
  await p.keyboard.down('ArrowLeft')
  await p.waitForTimeout(425)
  await p.keyboard.up('Space')
  await p.keyboard.up('ArrowLeft')
  await p.keyboard.press('c')
  await shot('pov')
  await p.keyboard.press('c')
  await p.keyboard.press('Escape')
  await check('#modal.pause')
  const frozen = await p.locator('#timer').textContent()
  await p.waitForTimeout(350)
  assert.equal(await p.locator('#timer').textContent(), frozen)
  await act('resume')
  await p.waitForFunction(
    () => !document.querySelector('audio').paused && document.querySelector('audio').currentTime > 0.25
  )
  await act('pause')
  await act('home')
  await act('events')
  await act('track', 0)
  await act('mode', 1)
  await recordLabel('计时')
  await act('acceptRace')
  await beforeRace()
  await check('#use-item', false)
  assert.match(await p.textContent('#race-note'), /首圈完赛后生成影子车/)
  await p.waitForSelector('dialog.results[open]', { timeout: 185000 })
  assert.equal(await p.locator('#standings').count(), 0)
  assert.equal(await p.textContent('.final-times span'), '计时新纪录')
  await shot('time-trial')
  const saved = await p.evaluate(() => ({
    record: JSON.parse(localStorage.getItem('neon-apex:v1')),
    replay: JSON.parse(localStorage.getItem('neon-apex:ghost:v1:0')),
  }))
  assert.equal(saved.record.car, 1)
  assert.equal(saved.record.colors[1], 1)
  assert.equal(saved.record.records['0-3'].time, saved.replay.time)
  assert.ok(saved.replay.trace.length > 900)
  console.log('Time trial and replay recorded', saved.replay.time)
  await p.reload()
  await beforeRace()
  await p.keyboard.down('s')
  await p.waitForFunction(() => document.querySelector('#record').className === 'behind')
  await p.waitForTimeout(680)
  await shot('replay')
  assert.match(await p.textContent('#record'), /落后 *\+\d+\.\d{3} s/)
  await p.keyboard.up('s')
  await p.keyboard.down('r')
  await p.waitForSelector('#restart-hold:visible')
  await shot('restart-hold')
  await p.waitForFunction(() => document.querySelector('#race-call').textContent === '3')
  await p.keyboard.up('r')
  await check('#restart-hold', false)
  assert.equal(await p.textContent('#timer'), '00:00.000')
  console.log('Hold to restart and live time-trial delta verified')
  await act('pause')
  await act('home')
  if (all) {
    await act('events')
    await act('mode', 0)
    await act('difficulty', 1)
    await act('acceptRace')
    await beforeRace()
    await check('#use-item', false)
    await p.waitForFunction(() => document.querySelector('#lap b').textContent === '02', null, {
      timeout: 120000,
    })
    await shot('lap-two')
    async function checkFinish(key, name) {
      await p.waitForSelector('dialog.results[open]', { timeout: 160000 })
      await p.waitForSelector('#standings li:nth-child(6)')
      assert.equal(await p.locator('#standings li').count(), 6)
      assert.equal(await p.locator('#standings li.you').count(), 1)
      const ranking = await p.locator('#standings time').allTextContents()
      assert.match(ranking[0], /^\d\d:\d\d\.\d{3}$/)
      const gaps = [0, ...ranking.slice(1).map(parseFloat)]
      assert.ok(gaps.every((v, i) => Number.isFinite(v) && v >= (gaps[i - 1] || 0)))
      const rank = await p.textContent('#standings .you i')
      assert.equal(rank, await p.textContent('#place'))
      const times = await p.evaluate(() => JSON.parse(localStorage.getItem('neon-apex:v1')).records)
      assert.equal(times[key].rank, Number(rank))
      assert.equal(times['0-3'].time, saved.replay.time)
      const [mins, sec] = ranking[0].split(':').map(Number)
      const mine = mins * 60 + sec + gaps[Number(rank) - 1]
      assert.ok(Math.abs(mine - times[key].time) < 0.002)
      await shot(name)
      console.log('Two-lap race', name, rank, times[key].time, 'Six finishers', ranking)
      return times
    }
    const street = await checkFinish('0-1', 'results')
    assert.ok(street['0-1'].time > 40)
    // On the easy setting there are usually still cars on track at the
    // finish. Check the complete result, including the one manual activation.
    assert.equal(await p.textContent('.final-times span'), '标准新纪录')
    await act('newEvent')
    const best = p.locator('.track-card .best b').first()
    const streetBest = await best.textContent()
    assert.match(streetBest, /^\d\d:\d\d\.\d{3}$/)
    await act('difficulty', 2)
    await recordLabel('专家')
    assert.equal(await best.textContent(), '--:--.---')
    await act('difficulty', 1)
    assert.equal(await best.textContent(), streetBest)
    await act('mode', 2)
    assert.equal(await best.textContent(), '--:--.---')
    await act('difficulty', 0)
    await act('acceptRace')
    await beforeRace()
    await p.waitForSelector('#use-item[data-item=rocket]:enabled')
    await p.keyboard.press('e')
    await p.keyboard.down('x')
    const item = await checkFinish('0-4', 'item-results')
    await p.keyboard.up('x')
    assert.equal(await p.textContent('.final-times span'), '休闲新纪录')
    assert.equal(item['0-1'].time, street['0-1'].time)
    assert.match(
      await p.locator('.report div').filter({ hasText: '道具使用' }).locator('dd').textContent(),
      /^1 \/ \d+$/
    )
  }
  await p.close()

  const phone = await open(true)
  const handheld = phone.p
  const preset = async (key, title) => {
    const direct = new URL(url)
    direct.searchParams.set('race', key)
    const res = await handheld.goto(direct.href, { timeout: 60000 })
    if (online) assert.equal(res.status(), 200)
    await handheld.waitForFunction(
      (title) => document.getElementById('now-course').textContent === title,
      title
    )
    assert.match(await handheld.textContent('#now-info'), /道具竞速/)
    await phone.check('#current.located')
    assert.match(await handheld.textContent('#now-info'), /已定位/)
    await handheld.waitForSelector('#current.located', { state: 'detached', timeout: 5500 })
    assert.equal(await handheld.textContent('#now-course'), title)
    assert.match(await handheld.textContent('#now-info'), /2 圈/)
  }
  await preset('skyport', '天穹空港')
  assert.equal(await handheld.textContent('#course-no'), '06 / 07')
  if (all) {
    await phone.act('events')
    await phone.act('mode', 1)
    await phone.act('acceptRace')
    await phone.beforeRace()
    const cue = async (part) =>
      handheld.waitForFunction((s) => document.getElementById('race-note').textContent.includes(s), part, {
        timeout: 29000,
      })
    await cue('跳板')
    await phone.shot('mobile-takeoff')
    await cue('腾空')
    await phone.shot('mobile-flight')
    await cue('飞跃')
    const text = await handheld.textContent('#race-note')
    assert.match(text, /飞跃 [1-9]\d+ m · 氮气/)
    console.log('Skyport automatic throttle landed', text)
    await phone.act('pause')
    await phone.act('home')
  }
  await preset('rift', '日蚀峡谷')
  assert.equal(await handheld.textContent('#course-no'), '07 / 07')
  if (all) {
    await handheld.setViewportSize({ width: 844, height: 390 })
    await phone.beforeRace()
    await phone.check('#junction')
    await phone.shot('mobile-rift')
    await phone.act('pause')
    await phone.act('home')
    await handheld.setViewportSize({ width: 390, height: 844 })
    console.log('Rift first fork in landscape passed')
  }
  await preset('jade', '翡翠熔炉')
  await phone.act('garage')
  await phone.p.waitForSelector('#garage:visible')
  assert.equal(await handheld.textContent('#car-name'), '赤焰')
  assert.equal(await handheld.textContent('#color-name'), '竞速红')
  assert.equal(await handheld.locator('#paints button').count(), 7)
  await phone.check('#mobile-index')
  assert.equal(await handheld.textContent('#mobile-index'), '04 / 04')
  await phone.shot('mobile-garage')
  await phone.act('inspect')
  await phone.act('inspectAngle', 3)
  const pinch = await phone.p.context().newCDPSession(phone.p)
  const tips = (gap) => [
    { x: 195 - gap, y: 360, id: 11 },
    { x: 195 + gap, y: 360, id: 12 },
  ]
  await pinch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tips(48) })
  await pinch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tips(65) })
  await pinch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await phone.shot('mobile-wheel')
  await phone.act('drive')
  assert.equal(await handheld.textContent('#equipped'), '赤焰 · 竞速红')
  await phone.act('events')
  await phone.act('track', 4)
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [667, 375],
    [768, 1024],
    [390, 844],
  ]) {
    await handheld.setViewportSize({ width, height })
    await handheld.waitForTimeout(260)
    assert.equal(await handheld.locator('.track-card[aria-pressed=true]').getAttribute('data-value'), '4')
    const hidden = await handheld.evaluate(() => {
      const list = [...document.querySelectorAll('#modal button')]
      return list
        .filter((b) => {
          const q = b.getBoundingClientRect()
          return !b.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2))
        })
        .map((b) => b.dataset.action + ' ' + b.dataset.value)
    })
    assert.deepEqual(hidden, [], width + 'px race selection')
  }
  await phone.shot('mobile-select')
  await phone.act('acceptRace')
  await phone.beforeRace()
  await phone.check('[data-hold=gas]', false)
  await phone.check('#junction')
  assert.match(await handheld.textContent('#junction'), /加速.*捷径/)
  await phone.shot('mobile-race')
  const session = await phone.p.context().newCDPSession(phone.p)
  const touchPoints = []
  for (const name of ['right', 'drift', 'boost']) {
    const box = await phone.p.locator('[data-hold=' + name + ']').boundingBox()
    touchPoints.push({ x: box.x + box.width / 2, y: box.y + box.height / 2, id: touchPoints.length + 1 })
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints })
  await phone.p.waitForTimeout(460)
  assert.equal(await phone.p.locator('.pressed').count(), 3)
  const left = await handheld.locator('[data-hold=left]').boundingBox()
  touchPoints[0] = { x: left.x + left.width / 2, y: left.y + left.height / 2, id: 1 }
  await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints })
  await handheld.waitForSelector('[data-hold=left].pressed')
  assert.equal(await handheld.locator('.pressed').count(), 3)
  assert.equal(await handheld.locator('[data-hold=right].pressed').count(), 0)
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  assert.equal(await phone.p.locator('.pressed').count(), 0)
  await phone.p.setViewportSize({ width: 844, height: 390 })
  await phone.shot('mobile-wide')
  await phone.act('pause')
  await phone.act('settings')
  await phone.act('toggle', 'automatic')
  await phone.act('close')
  await phone.act('resume')
  await phone.check('[data-hold=gas]')
  const gas = await handheld.locator('[data-hold=gas]').boundingBox()
  const manual = [{ x: gas.x + gas.width / 2, y: gas.y + gas.height / 2, id: 1 }]
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: manual })
  await handheld.waitForSelector('[data-hold=gas].pressed')
  await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
  assert.equal(await handheld.locator('.pressed').count(), 0)
  await phone.act('pause')
  await phone.act('home')
  await preset('sakura', '绯樱回廊')
  await phone.act('settings')
  await phone.act('toggle', 'automatic')
  await phone.act('close')
  await phone.act('events')
  await phone.act('track', 3)
  await phone.act('acceptRace')
  await phone.beforeRace()
  await phone.check('#junction')
  await phone.shot('mobile-jade')
  const phoneSlot = handheld.locator('#use-item')
  await handheld.waitForSelector('#use-item[data-item=rocket]:enabled')
  assert.equal(await handheld.textContent('#item-name'), '释放火箭')
  await phone.shot('mobile-item-ready')
  await phone.act('pause')
  await phone.act('settings')
  await phone.act('toggle', 'automatic')
  await phone.act('close')
  await phone.act('resume')
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [360, 720],
    [768, 1024],
    [844, 390],
  ]) {
    await handheld.setViewportSize({ width, height })
    await handheld.waitForTimeout(225)
    assert.equal(await phoneSlot.getAttribute('data-item'), 'rocket')
    const clear = await phoneSlot.evaluate((el) => {
      const b = el.getBoundingClientRect()
      return (
        b.width >= 44 &&
        b.height >= 44 &&
        b.top >= 0 &&
        b.bottom <= innerHeight &&
        b.left >= 0 &&
        b.right <= innerWidth &&
        el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)) &&
        [...document.querySelectorAll('#touch [data-hold],#map,.dashboard')].every((other) => {
          const a = other.getBoundingClientRect()
          return a.left >= b.right || a.right <= b.left || a.top >= b.bottom || a.bottom <= b.top
        })
      )
    })
    assert.equal(clear, true, 'accessible item button ' + width + 'x' + height)
    for (const action of ['camera', 'pause']) {
      const icon = await handheld.locator('[data-action=' + action + ']').boundingBox()
      assert.ok(icon.width >= 44 && icon.height >= 44)
    }
    if (width === 844) {
      const slot = await phoneSlot.boundingBox()
      const dash = await handheld.locator('.dashboard').boundingBox()
      assert.ok(slot.x + slot.width + 10 < dash.x)
      assert.ok(Math.abs(slot.y + slot.height / 2 - dash.y - dash.height / 2) < 2)
    }
  }
  await phone.shot('mobile-item-wide')
  // A tap while two other fingers are already down must not release either
  // steering or the manual accelerator. No compatibility click may re-fire.
  const fingers = []
  for (const selector of ['[data-hold=gas]', '[data-hold=left]', '#use-item']) {
    const box = await handheld.locator(selector).boundingBox()
    fingers.push({ x: box.x + box.width / 2, y: box.y + box.height / 2, id: 40 + fingers.length })
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers.slice(0, 2) })
  assert.equal(await handheld.locator('.pressed').count(), 2)
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers })
  await handheld.waitForSelector('#use-item:disabled')
  assert.equal(await phoneSlot.getAttribute('data-item'), '')
  assert.equal(await handheld.locator('.pressed').count(), 2)
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  assert.equal(await handheld.locator('.pressed').count(), 0)
  await phone.act('pause')
  await phone.act('restart')
  await handheld.waitForSelector('#drive:visible')
  assert.ok(await phoneSlot.isDisabled())
  assert.equal(await phoneSlot.getAttribute('data-item'), '')
  await phone.act('pause')
  await phone.act('home')
  console.log('Mobile held item across rotation, three-finger release, and restart passed')
  console.log(
    'Four preset URLs, six viewports, touch steering, multitouch, manual throttle and cancellation passed'
  )
  await phone.p.close()
  assert.deepEqual(errors, [])
  console.log(
    'All browser checks passed.',
    online ? 'Only resources from this Pages site were requested.' : 'No external asset requests.'
  )
} finally {
  await browser.close()
}
