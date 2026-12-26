import { cars, circuits, paints, difficulties, modes, timeText, pad2 } from './circuits.js'
import { recordKey } from './profile.js'
import { drawMap } from './maps.js'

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
  return (
    heading('操作指南', 'HOW TO RACE') +
    '<div class="guide-content"><div class="controls-table"><div><strong>动作</strong><span>键盘</span><span>手柄</span></div>' +
    keys +
    '</div>' +
    '<div class="tips"><h3>' +
    icon('wheel') +
    ' 驾驶技巧</h3>' +
    '<p><b>入弯</b> 跟随路边箭头转向，急弯前松油或轻刹。撞上护栏会损失速度。</p>' +
    '<p><b>漂移</b> 时速超过 58 km/h 后，转向时按住漂移键蓄能。持续 0.35 秒再松开，可短暂提速。</p>' +
    '<p><b>氮气</b> 驶过青色加速带或跟在对手车尾都能蓄能。直道按住氮气键冲刺。</p>' +
    '<p><b>触屏</b> 在设置中' +
    (touch ? '可单独调整自动油门。' : '打开触屏按键和自动油门。') +
    '左侧转向，右侧操作踏板。</p></div></div>' +
    '<div class="dialog-foot"><small>F 全屏　 M 静音　 R 重新比赛</small>' +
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
  }
  present(kind, markup, cls = kind) {
    const stay = this.kind === kind
    const scroll = stay ? this.dialog.scrollTop : 0
    const focus = stay ? document.activeElement?.dataset : {}
    this.kind = kind
    this.dialog.className = 'dialog ' + cls
    this.dialog.removeAttribute('aria-description')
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
    this.dialog.close()
    document.activeElement?.blur()
  }
  home() {
    const p = this.p,
      t = circuits[p.track]
    $('course-no').textContent = pad2(p.track + 1) + ' / 03'
    $('now-course').textContent = t.name
    $('now-info').textContent = modes[p.mode] + '  ·  ' + (p.mode ? '1 圈' : '2 圈')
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
    $('color-name').textContent = paints[paint][0]
    $('car-stats').innerHTML = ['极速', '加速', '操控']
      .map(
        (n, i) =>
          '<div><span>' +
          n +
          '</span><i><b style="width:' +
          c.stats[i] +
          '%"></b></i><em>' +
          (i === 0 ? c.max + ' <small>km/h</small>' : c.stats[i]) +
          '</em></div>'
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
    if (reset) this.draft = { track: this.p.track, mode: this.p.mode, difficulty: this.p.difficulty }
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
          t.light +
          ' <em>/</em> ' +
          (t.length / 1000).toFixed(2) +
          ' km <em>/</em> ' +
          (d.mode ? '1' : '2') +
          ' 圈</div>' +
          '<div class="best">' +
          icon('clock') +
          '最佳 <b>' +
          timeText(info?.time) +
          '</b></div>'
        return btn('track', i, body, i === d.track, 'track-card')
      })
      .join('')
    const choose = d.mode
      ? choiceLabel('影子车', toggle('showGhost', this.p.showGhost))
      : choiceLabel('对手难度', options(difficulties, d.difficulty, 'difficulty'))
    this.present(
      'events',
      heading('赛事选择', 'RACE SELECT') +
        '<div class="event-mode">' +
        options([icon('flag') + '街头竞速', icon('clock') + '计时挑战'], d.mode, 'mode') +
        '<p>' +
        (d.mode ? '独自跑完一圈，挑战自己的最快纪录。' : '与 5 名对手竞速，两圈后率先冲线获胜。') +
        '</p></div>' +
        '<div class="course-set">' +
        cards +
        '</div>' +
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
      '<div class="dialog-foot">' +
      press('sound', p.mute ? '取消静音' : '静音', p.mute ? 'mute' : 'sound') +
      press('close', '完成', 'tick', 'primary') +
      '</div>'
    this.present('settings', content)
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
        modes[p.mode] +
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
  finish(r, result) {
    const trial = r.mode,
      win = trial ? r.time < (result.old?.time || Infinity) : r.place === 1
    const subtitle = trial ? 'TIME TRIAL' : 'STREET RACE'
    const head = trial ? (result.pb ? '个人最佳' : '计时完成') : win ? '冠军！' : '第 ' + r.place + ' 名'
    const times =
      '<div class="final-times"><b>' +
      timeText(r.time) +
      '</b>' +
      (result.pb ? '<span>新纪录</span>' : '') +
      '</div>'
    const detail = (name, v) => '<div><dt>' + name + '</dt><dd>' + v + '</dd></div>'
    const lines =
      (trial
        ? detail('此前最佳', timeText(result.old?.time))
        : r.lapTimes.map((v, i) => detail('第 ' + (i + 1) + ' 圈', timeText(v))).join('')) +
      detail('最高时速', Math.round(r.speedMax) + ' km/h') +
      detail('漂移距离', Math.round(r.totalSlide) + ' m') +
      detail('加速带', r.pads + ' 次')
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
        times +
        '<dl class="report">' +
        lines +
        '</dl><p class="finish-note">' +
        note +
        '</p>' +
        press('restart', '再来一局', 'retry', 'primary') +
        '<div class="buttons">' +
        press('newEvent', '选择赛事', 'flag') +
        press('home', '主菜单', 'home') +
        '</div>'
    )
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
