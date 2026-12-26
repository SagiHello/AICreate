import { cars, circuits, paints, difficulties, modes, timeText, pad2 } from './circuits.js'
import { recordKey, recordInventory } from './profile.js'
import { drawMap } from './maps.js'
import { catalogue } from './items.js'
import { symbols } from './item-fx.js'
const raceName = (p) => (p.items && !p.mode ? '道具竞速' : modes[p.mode])
export const itemIcon = (key) =>
  '<svg class="item-symbol" style="color:' +
  catalogue[key].color +
  '" aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" stroke="none" d="' +
  symbols[key] +
  '"/></svg>'

export const $ = (id) => document.getElementById(id)
export const icon = (id, cls = '') =>
  '<svg aria-hidden="true" class="' + cls + '"><use href="#i-' + id + '"/></svg>'
const closeButton =
  '<button class="icon close" data-action="close" aria-label="关闭">' + icon('close') + '</button>'
const press = (act, title, ic, cls = 'muted') =>
  '<button class="' + cls + '" data-action="' + act + '">' + (ic ? icon(ic) : '') + title + '</button>'
const btn = (act, val, label, selected, cls = '') =>
  '<button data-action="' +
  act +
  '" data-value="' +
  val +
  '" aria-pressed="' +
  (selected ? 'true' : 'false') +
  '" class="' +
  cls +
  '">' +
  label +
  '</button>'
const heading = (title, en, close = true) =>
  '<header><h2 id="modal-title">' +
  title +
  '</h2><span>' +
  en +
  '</span>' +
  (close ? closeButton : '') +
  '</header>'
function options(values, active, action) {
  return '<div class="seg">' + values.map((v, i) => btn(action, i, v, i === active)).join('') + '</div>'
}
function toggle(name, val) {
  return (
    '<button class="switch" role="switch" aria-label="' +
    switchNames[name] +
    '" aria-checked="' +
    val +
    '" data-action="toggle" data-value="' +
    name +
    '"><i></i></button>'
  )
}
const switchNames = {
  automatic: '自动油门',
  touch: '触屏按键',
  reduced: '减少动态效果',
  showGhost: '计时影子车',
}
function slider(prop, val, title) {
  return (
    '<div class="setting"><label for="' +
    prop +
    '">' +
    title +
    '</label><input id="' +
    prop +
    '" type="range" value="' +
    val +
    '" min="0" max="100" step="1"><output for="' +
    prop +
    '">' +
    val +
    '</output></div>'
  )
}
const guideRows = [
  ['加速 / 刹车', 'W S', '↑ ↓', 'RT / LT'],
  ['左右转向', 'A D', '← →', '左摇杆'],
  ['漂移', 'SPACE', '', 'A'],
  ['氮气加速', 'SHIFT', 'X', 'X'],
  ['释放道具', 'E', '', 'B'],
  ['切换视角', 'C', '', 'Y'],
  ['暂停 / 继续', 'ESC', 'P', '菜单'],
]
const keycaps = (text) =>
  text
    .split(' ')
    .map((k) => '<kbd>' + k + '</kbd>')
    .join('')
const choiceLabel = (t, v) => '<div class="setting"><span>' + t + '</span>' + v + '</div>'
function guide(touch) {
  const props = Object.entries(catalogue)
    .map(
      ([key, item]) => '<div>' + itemIcon(key) + '<b>' + item.name + '</b><span>' + item.tip + '</span></div>'
    )
    .join('')
  const keys = guideRows
    .map(
      ([name, a, b, g]) =>
        '<div><strong>' +
        name +
        '</strong><span>' +
        keycaps(a) +
        (b ? ' <i>或</i> ' + keycaps(b) : '') +
        '</span><span>' +
        g +
        '</span></div>'
    )
    .join('')
  const table =
    '<div class="controls-table"><div><strong>动作</strong><span>键盘</span><span>手柄</span></div>' +
    keys +
    '</div>'
  const tips =
    '<div class="tips">' +
    (touch ? '' : '<h3>' + icon('wheel') + ' 驾驶技巧</h3>') +
    '<p><b>入弯</b> 跟随路边箭头转向，急弯前松油或轻刹。撞上护栏会损失速度。</p>' +
    '<p><b>漂移</b> 时速达到 58 km/h 后转向并按住漂移键。蓝、橙、紫三段在 0.35、0.80、1.35 秒亮起，松开加速。</p>' +
    '<p><b>氮气</b> 驶过青色加速带或跟在对手车尾都能蓄能。直道按住氮气键冲刺。</p>' +
    (touch ? '' : '<p><b>触屏</b> 在设置中打开触屏按键。自动油门可独立切换，关闭后显示油门踏板。</p>') +
    '<p><b>飞跃</b> 对准黄色箭头加速上板，平稳落地补充氮气。也可走两侧平路。</p>' +
    '<p><b>分岔</b> 提前靠左或靠右选路。青色高架有加速带，金色捷径更短。</p></div>'
  const items =
    '<section class="guide-items"><h3>道具竞速 <small>' +
    (touch ? '拾取后点按释放' : '按 E 或手柄 B 释放') +
    '</small></h3><p>可存一个道具，香蕉皮立即触发。后两名更容易获得火箭或护盾。来袭时按提示开盾，火箭无目标时也可转盾。</p>' +
    props +
    '</section>'
  const phone =
    '<div class="phone-tip"><b>双手触控</b>' +
    '<span>左手滑动换向，右手控制漂移、刹车和氮气。</span>' +
    '<span>道具键亮起后，点按释放。转向时也能用。</span>' +
    '<span>关闭自动油门后，右侧显示手动油门踏板。</span></div>'
  const more =
    '<div class="extra-guides"><details class="other-input"><summary>驾驶技巧与分岔选路</summary>' +
    tips +
    '</details><details class="other-input"><summary>键盘与手柄操作</summary>' +
    table +
    '</details></div>'
  return (
    heading('操作指南', 'HOW TO RACE') +
    (touch
      ? '<div class="guide-content on-phone">' + phone + items + more + '</div>'
      : '<div class="guide-content">' + table + tips + '</div>' + items) +
    '<div class="dialog-foot"><small>' +
    (touch ? '支持横屏和竖屏' : 'F 全屏　 M 静音　 长按 R 0.9 秒重开') +
    '</small>' +
    press('close', '知道了', 'tick', 'primary') +
    '</div>'
  )
}

export class Panels {
  constructor(profile, artUrls) {
    this.p = profile
    this.urls = artUrls
    this.dialog = $('modal')
    this.kind = ''

    this.draft = null
    this.returnTo = ''
    this.located = false
    this.pendingScope = null
  }
  present(kind, markup, cls = kind) {
    const stay = this.kind === kind
    const scroll = stay ? this.dialog.scrollTop : 0
    const focus = stay ? document.activeElement?.dataset : {}
    this.kind = kind
    this.dialog.className = 'dialog ' + cls
    this.dialog.removeAttribute('aria-description')
    this.dialog.removeAttribute('aria-describedby')
    this.dialog.innerHTML = markup
    if (!this.dialog.open) this.dialog.showModal()
    const select = focus?.action
      ? this.dialog.querySelector(
          '[data-action="' +
            focus.action +
            '"]' +
            (focus.value !== undefined ? '[data-value="' + focus.value + '"]' : '')
        )
      : null
    const el = select || this.dialog.querySelector('.primary') || this.dialog.querySelector('button')
    el?.focus({ preventScroll: true })
    this.dialog.scrollTop = scroll
  }
  hide() {
    this.kind = ''
    this.returnTo = ''
    this.pendingScope = null
    this.dialog.close()
    document.activeElement?.blur()
  }
  locate() {
    this.located = true
    this.home()
    this.locationTimer = setTimeout(() => this.finishLocation(), 2800)
  }
  finishLocation() {
    clearTimeout(this.locationTimer)
    this.located = false
    this.home()
  }
  home() {
    const p = this.p,
      t = circuits[p.track]
    $('item-shortcut').hidden = !p.items || !!p.mode || p.touch
    $('course-no').textContent = pad2(p.track + 1) + ' / ' + pad2(circuits.length)
    $('now-course').textContent = t.name
    const [paintName, paintColor] = paints[p.colors[p.car]]
    $('equipped').textContent = cars[p.car].name + ' · ' + paintName
    $('equipped').style.setProperty('--swatch', paintColor)
    $('current').classList.toggle('located', this.located)
    $('current').setAttribute(
      'aria-label',
      (this.located ? '已定位' : '当前赛道') + t.name + '，选择赛道与比赛模式'
    )
    $('now-info').textContent = this.located
      ? '已定位 · ' + raceName(p)
      : raceName(p) + '  ·  ' + (p.mode ? '1 圈' : '2 圈')
    drawMap($('mini-course'), t)
    $('audio-icon').setAttribute('href', p.mute ? '#i-mute' : '#i-sound')
    const sound = $('audio-icon').closest('button')
    sound.title = p.mute ? '取消静音 (M)' : '静音 (M)'
    sound.setAttribute('aria-label', sound.title)
  }
  garage(car, paint) {
    const c = cars[car]
    $('car-name').textContent = c.name
    $('car-model').textContent = c.model + '   /   ' + c.type
    $('car-index').textContent = pad2(car + 1) + ' / ' + pad2(cars.length)
    $('mobile-index').textContent = $('car-index').textContent
    $('color-name').textContent = paints[paint][0]
    const equipped = cars[this.p.car]
    const delta = (i) => {
      const d = i ? c.stats[i] - equipped.stats[i] : c.max - equipped.max
      if (!d) return ''
      const unit = i ? '' : ' km/h'
      return (
        '<strong class="' +
        (d > 0 ? 'gain' : 'loss') +
        '" title="与' +
        equipped.name +
        '相比" aria-label="比' +
        equipped.name +
        (d > 0 ? '高' : '低') +
        Math.abs(d) +
        unit +
        '">' +
        (d > 0 ? '+' : '−') +
        Math.abs(d) +
        '</strong>'
      )
    }
    $('car-stats').classList.toggle('compare', car !== this.p.car)
    $('car-stats').setAttribute(
      'aria-label',
      car !== this.p.car ? '与当前车辆' + equipped.name + '对比' : '当前车辆性能'
    )
    $('car-stats').innerHTML = ['极速', '加速', '操控']
      .map(
        (n, i) =>
          '<div><span>' +
          n +
          '</span><i><b style="width:' +
          c.stats[i] +
          '%"></b></i><em>' +
          (i === 0 ? c.max + ' <small>km/h</small>' : c.stats[i]) +
          '</em>' +
          delta(i) +
          '</div>'
      )
      .join('')
    $('paints').innerHTML = paints
      .map(([name, hex], i) =>
        btn(
          'paint',
          i,
          '<span style="--paint:' +
            hex +
            '" aria-label="' +
            name +
            '">' +
            (i === paint ? icon('tick') : '') +
            '</span>',
          paint === i
        )
      )
      .join('')
  }
  events(reset = false) {
    if (reset)
      this.draft = {
        track: this.p.track,
        mode: this.p.mode,
        difficulty: this.p.difficulty,
        items: this.p.items,
      }
    const d = this.draft
    const selected = circuits[d.track]
    const cards = circuits
      .map((t, i) => {
        const info = this.p.records[recordKey(d, i)]
        const bg = this.urls[i]
        const body =
          '<div class="course-art" style="background-image:url(' +
          bg +
          ')">' +
          '<span class="index">0' +
          (i + 1) +
          '</span><canvas id="route-' +
          i +
          '"></canvas><i>' +
          icon('tick') +
          '</i></div>' +
          '<div class="course-title"><b>' +
          t.name +
          '</b><span>' +
          t.level +
          '</span></div>' +
          '<div class="course-meta">' +
          '<span class="course-zone">' +
          (t.forks.length ? t.forks.length + ' 处分岔' : t.light) +
          ' <em>/</em> </span>' +
          (t.length / 1000).toFixed(2) +
          ' km <em>/</em> ' +
          (d.mode ? '1' : '2') +
          ' 圈</div>' +
          (i >= 5
            ? '<div class="course-features">' +
              (t.blocks.length - 1) +
              ' 个直角弯　' +
              t.ramps.length +
              ' 处跳板</div>'
            : '') +
          '<div class="best">' +
          icon('clock') +
          (d.mode ? '计时' : difficulties[d.difficulty]) +
          '最佳 <b>' +
          timeText(info?.time) +
          '</b></div>'
        return btn('track', i, body, i === d.track, i >= 5 ? 'track-card endurance' : 'track-card')
      })
      .join('')
    const choose = d.mode
      ? choiceLabel('影子车', toggle('showGhost', this.p.showGhost))
      : choiceLabel('对手难度', options(difficulties, d.difficulty, 'difficulty'))
    this.present(
      'events',
      heading('赛事选择', 'RACE SELECT') +
        '<div class="event-mode">' +
        '<div class="seg">' +
        btn('mode', 2, icon('bolt') + '道具竞速', !d.mode && d.items) +
        btn('mode', 0, icon('flag') + '街头竞速', !d.mode && !d.items) +
        btn('mode', 1, icon('clock') + '计时挑战', !!d.mode) +
        '</div>' +
        '<p>' +
        (d.mode
          ? this.p.showGhost && !this.p.records[recordKey(d)]
            ? '首圈完赛后生成影子车，下一局同场挑战。'
            : '独自跑完一圈，挑战自己的最快纪录。'
          : d.items
            ? this.p.touch
              ? '拾取后点按释放，避开香蕉皮。'
              : '拾取后按 E 释放，避开香蕉皮。'
            : '六车两圈，利用加速带和跳板争先。') +
        '</p></div>' +
        '<div class="course-set">' +
        cards +
        '</div>' +
        (d.items && !d.mode
          ? '<div class="item-ribbon">' +
            Object.entries(catalogue)
              .map(([key, a]) => '<span>' + itemIcon(key) + a.name + '</span>')
              .join('') +
            '</div>'
          : '') +
        '<div class="event-foot">' +
        choose +
        press('acceptRace', '确认选择', 'tick', 'primary') +
        '</div>'
    )
    this.dialog.setAttribute('aria-description', selected.name)
    for (const c of circuits) drawMap($('route-' + c.id), c)
  }
  settings() {
    const p = this.p
    const native = document.documentElement.dataset.platform === 'android'
    const download = native
      ? ''
      : '<a class="muted android-link" href="https://sagihello.github.io/AICreate/ChatGpt/SaiBo/android/" target="_blank" rel="noopener noreferrer" aria-label="Android 版下载，在新标签页打开">' +
        icon('download') +
        'Android 版下载</a>'
    const content =
      heading('设置', 'SETTINGS') +
      '<div class="settings-list">' +
      choiceLabel('画面质量', options(['流畅', '均衡', '精细'], p.quality, 'quality')) +
      choiceLabel('驾驶视角', options(['追车', '车头'], p.camera, 'pov')) +
      Object.keys(switchNames)
        .map((k) => choiceLabel(switchNames[k], toggle(k, p[k])))
        .join('') +
      slider('music', p.music, '背景音乐') +
      slider('effects', p.effects, '游戏音效') +
      '</div>' +
      '<div class="settings-actions' +
      (native ? ' native' : '') +
      '">' +
      press('sound', p.mute ? '取消静音' : '静音', p.mute ? 'mute' : 'sound') +
      download +
      press('records', '成绩管理', 'cup') +
      press('close', '完成', 'tick', 'primary') +
      '</div>'
    this.present('settings', content)
  }
  records(note = '', error = false) {
    this.pendingScope = null
    const counts = recordInventory(this.p)
    const empty = !counts.some(({ bests, ghost }) => bests || ghost)
    const rows = counts
      .map(({ bests, ghost }, track) => {
        const name = circuits[track].name
        return (
          '<li' +
          (track === this.p.track ? ' class="selected"' : '') +
          '>' +
          '<span class="record-no">' +
          pad2(track + 1) +
          '</span><span class="record-track"><b>' +
          name +
          '</b><small>' +
          bests +
          ' 项最佳' +
          (ghost ? ' · 有影子车' : '') +
          '</small></span>' +
          '<button class="record-clear" aria-label="清除' +
          name +
          '的纪录和影子车" data-action="askClear" data-value="' +
          track +
          '"' +
          (!bests && !ghost ? ' disabled' : '') +
          '>清除</button></li>'
        )
      })
      .join('')
    this.present(
      'records',
      heading('成绩管理', 'RECORDS') +
        '<p class="record-note' +
        (error ? ' failed' : note ? ' done' : '') +
        '" role="status">' +
        (note || (empty ? '本机还没有最佳成绩或影子车。' : '按赛道清除本机纪录和影子车，下一步确认。')) +
        '</p><ul class="record-list">' +
        rows +
        '</ul>' +
        '<div class="dialog-foot">' +
        '<button class="muted danger" data-action="askClear" data-value="all"' +
        (empty ? ' disabled' : '') +
        '>清除全部</button>' +
        press('close', '返回设置', 'back', 'primary') +
        '</div>'
    )
  }
  confirmClear(scope) {
    const selected = recordInventory(this.p).filter((_, i) => scope === 'all' || scope === i)
    const bests = selected.reduce((sum, row) => sum + row.bests, 0)
    const ghosts = selected.filter((row) => row.ghost).length
    if (!bests && !ghosts) return this.records()
    this.pendingScope = scope
    const label = scope === 'all' ? '全部 ' + circuits.length + ' 条赛道' : circuits[scope].name
    this.present(
      'confirmClear',
      heading('确认清除', 'RESET', false) +
        '<div id="clear-details"><strong>' +
        label +
        '</strong>' +
        '<p>将删除本机各模式、各难度下的 <b>' +
        bests +
        ' 项最佳成绩</b>和 <b>' +
        ghosts +
        ' 份影子车</b>。</p>' +
        '<p><em>清除后无法恢复。</em>车辆、涂装和设置会保留。</p>' +
        (this.returnTo === 'pause' && (scope === 'all' || scope === this.p.track)
          ? '<p>这场比赛继续跑完后会重新记成绩。</p>'
          : '') +
        '</div><div class="dialog-foot">' +
        press('records', '取消', '', 'primary') +
        press('confirmClear', scope === 'all' ? '确认全部清除' : '确认清除', '', 'muted danger') +
        '</div>'
    )
    this.dialog.setAttribute('aria-describedby', 'clear-details')
    // A rapid double tap on a track should never accept the next dialog.
    const confirm = this.dialog.querySelector('[data-action="confirmClear"]')
    confirm.disabled = true
    setTimeout(() => {
      confirm.disabled = false
    }, 420)
  }
  guide() {
    this.present('guide', guide(this.p.touch))
  }
  pause() {
    const p = this.p
    this.present(
      'pause',
      heading('比赛暂停', 'PAUSED', false) +
        '<div class="resume-info">' +
        circuits[p.track].name +
        '　 /　' +
        raceName(p) +
        (p.mode ? '' : '　 /　' + difficulties[p.difficulty]) +
        '</div>' +
        '<div class="stack">' +
        press('resume', '继续比赛', 'play', 'primary') +
        press('restart', '重新比赛', 'retry') +
        '<div class="buttons">' +
        press('settings', '设置', 'settings') +
        press('guide', '操作指南', 'guide') +
        '</div>' +
        press('home', '返回主菜单', 'home') +
        '</div>'
    )
  }
  showOrder(r) {
    const list = $('standings')
    const field = r.standings()
    const step = () => {
      if (!list.isConnected) return
      const start = performance.now()
      let batch
      do {
        batch = field.next()
      } while (!batch.done && performance.now() - start < 4)
      if (!batch.done) return requestAnimationFrame(step)
      list.innerHTML = batch.value
        .map((d, i) => {
          const time = d.gap == null ? '未完赛' : i === 0 ? timeText(d.time) : '+' + d.gap.toFixed(3) + ' s'
          return (
            '<li' +
            (d.id < 0 ? ' class="you"' : '') +
            '><i>' +
            pad2(i + 1) +
            '</i><b style="--paint:' +
            paints[d.paint][1] +
            '">' +
            d.name +
            '</b><span>' +
            cars[d.car].name +
            '</span><time>' +
            time +
            '</time></li>'
          )
        })
        .join('')
      list.removeAttribute('aria-busy')
    }
    step()
  }
  finish(r, result) {
    const trial = r.mode,
      win = trial ? r.time < (result.old?.time || Infinity) : r.place === 1
    const subtitle = trial ? 'TIME TRIAL' : r.items ? 'ITEM RACE' : 'STREET RACE'
    const head = trial ? (result.pb ? '个人最佳' : '计时完成') : win ? '冠军！' : '第 ' + r.place + ' 名'
    const times =
      '<div class="final-times"><b>' +
      timeText(r.time) +
      '</b>' +
      (result.pb ? '<span>' + (trial ? '计时' : difficulties[r.difficulty]) + '新纪录</span>' : '') +
      '</div>'
    const detail = (name, v) => '<div><dt>' + name + '</dt><dd>' + v + '</dd></div>'
    const lines =
      (trial
        ? detail('此前最佳', timeText(result.old?.time))
        : r.lapTimes.map((v, i) => detail('第 ' + (i + 1) + ' 圈', timeText(v))).join('')) +
      detail('最高时速', Math.round(r.speedMax) + ' km/h') +
      detail('漂移距离', Math.round(r.totalSlide) + ' m') +
      detail('加速带', r.pads + ' 次') +
      (r.player.jumps
        ? detail('飞跃 / 最远', r.player.jumps + ' 次 / ' + Math.round(r.longestJump) + ' m')
        : '') +
      (r.items
        ? detail('道具使用 / 命中', r.player.uses + ' / ' + r.player.strikes) +
          detail('护盾抵挡 / 打滑', r.player.blocks + ' / ' + r.player.slips)
        : '')
    const note = !result.saved
      ? '当前浏览器没有保存成绩，纪录仅在本次打开期间有效。'
      : result.storedGhost
        ? '已保存本圈影子车，下次计时可与它同场。'
        : ''
    this.present(
      'results',
      heading(head, subtitle, false) +
        '<p class="finish-info">' +
        r.course.name +
        '　 /　' +
        r.spec.name +
        (trial ? '' : '　 /　' + difficulties[r.difficulty]) +
        '</p>' +
        '<div class="result-grid"><div>' +
        times +
        '<dl class="report">' +
        lines +
        '</dl></div>' +
        (trial
          ? ''
          : '<section class="classification"><h3>完赛排名<small>冠军用时 / 差距</small></h3><ol id="standings" aria-busy="true" aria-label="完赛排名">正在计算完赛成绩…</ol></section>') +
        '</div><p class="finish-note">' +
        note +
        '</p>' +
        press('restart', '再来一局', 'retry', 'primary') +
        '<div class="buttons">' +
        press('newEvent', '选择赛事', 'flag') +
        press('home', '主菜单', 'home') +
        '</div>',
      trial ? 'results' : 'results field-results'
    )
    if (!trial) this.showOrder(r)
  }
  error() {
    this.present(
      'error',
      heading('无法启动 3D 画面', 'WEBGL 2') +
        '<p>请在浏览器设置中启用图形加速，或使用支持 WebGL 2 的浏览器。切换后可重新加载游戏。</p>' +
        press('reload', '重新加载', 'retry', 'primary')
    )
  }
}
export function notify(message) {
  const el = $('snack')
  el.textContent = message
  clearTimeout(notify.id)
  notify.id = setTimeout(() => (el.textContent = ''), 2300)
}
