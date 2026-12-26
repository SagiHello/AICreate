import * as T from 'three'
import { canvasTexture, glows } from './geometry.js'
import { randomSource } from './circuits.js'
import midnight from '../assets/midnight.webp'
import ember from '../assets/ember.webp'
import ion from '../assets/ion.webp'
import posters from '../assets/billboards.webp'

const image = async (src) => {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

export function tile(i, cols = 4, rows = 4) {
  const x = (i % cols) / cols,
    y = 1 - Math.floor(i / cols) / rows,
    margin = 0.0016
  return [x + margin, y - margin, x + 1 / cols - margin, y - 1 / rows + margin]
}
function ads(pic) {
  return canvasTexture(2048, 2048, (c, w, h) => {
    const box = 512
    const fill = (color, x = 0, y = 0, dx = box, dy = box) => {
      c.fillStyle = color
      c.fillRect(x, y, dx, dy)
    }
    const label = (text, color, size, x, y, font = 'Arial Black, sans-serif', max = 486) => {
      c.fillStyle = color
      c.font = '900 ' + size + 'px ' + font
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(text, x, y, max)
    }
    const block = (i, fn) => {
      c.save()
      c.translate((i % 4) * box, Math.floor(i / 4) * box)
      c.beginPath()
      c.rect(0, 0, box, box)
      c.clip()
      fn()
      c.restore()
    }
    const bars = (color, n = 8) => {
      for (let i = 0; i < n; i++) {
        c.beginPath()
        c.moveTo(i * 78 - 36, 0)
        c.lineTo(i * 78 + 12, 0)
        c.lineTo(i * 78 - 17, 36)
        c.lineTo(i * 78 - 65, 36)
        c.fillStyle = color
        c.fill()
      }
    }
    for (let i = 0; i < 4; i++) {
      const n = pic.width / 2
      block(i, () => {
        c.drawImage(pic, (i % 2) * n + 4, Math.floor(i / 2) * n + 4, n - 8, n - 8, 0, 0, box, box)
        fill(['#ff087b19', '#13eaff26', '#fff14921', '#aa44ff18'][i])
      })
    }
    const glyphs = [
      ['夜驰', 'NIGHT RUN', '#ff0e74', '#fff7ec'],
      ['電光', 'VOLT   /   86', '#03246c', '#00f9ff'],
      ['極速', 'APEX   RACING', '#dfff00', '#0f1327'],
      ['未来', 'FUTURE CLUB', '#6112ed', '#edebff'],
    ]
    for (let j = 0; j < glyphs.length; j++)
      block(4 + j, () => {
        const [a, en, bg, fg] = glyphs[j]
        fill(bg)
        bars(fg)
        label(a[0], fg, 184, 256, 143)
        label(a[1], fg, 184, 256, 328)
        fill(fg, 31, 424, 449, 7)
        label(en, fg, 58, 256, 467)
      })
    for (const i of [8, 9])
      block(i, () => {
        fill('#050919')
        const color = i === 8 ? '#f2ff1b' : '#36f9ff'
        fill(color, 0, 2, 512, 10)
        fill(color, 0, 500, 512, 10)
        for (let j = 0; j < 3; j++) {
          c.save()
          c.translate(36 + j * 147, 51)
          c.beginPath()
          for (const [x, y] of [
            [0, 0],
            [76, 0],
            [159, 205],
            [76, 410],
            [0, 410],
            [83, 205],
          ])
            c.lineTo(x, y)
          c.closePath()
          c.fillStyle = color
          c.shadowColor = color
          c.shadowBlur = 24
          c.fill()
          c.restore()
        }
      })
    block(10, () => {
      fill('#020719')
      label('N E O N', '#fafaff', 134, 256, 121)
      c.save()
      c.transform(1, 0, -0.22, 1, 58, 0)
      label('APEX', '#e5ff12', 197, 256, 289)
      c.restore()
      fill('#e5ff12', 25, 388, 462, 8)
      label('RACING   //   DIVISION', '#54f9ff', 48, 256, 452)
    })
    block(11, () => {
      fill('#10214d')
      c.strokeStyle = '#ff4ae7'
      c.lineWidth = 14
      for (let k = 0; k < 5; k++) {
        c.beginPath()
        c.arc(256, 239, 195 - 30 * k, 0, Math.PI * 2)
        c.stroke()
      }
      fill('#10214d', 0, 165, 512, 146)
      label('ZERO', '#3fffff', 148, 256, 248)
      label('都市速递', '#fbdcff', 67, 256, 470)
    })
    for (const i of [12, 13, 14])
      block(i, () => {
        fill(['#f51453', '#12b6ff', '#763cff'][i - 12])
        bars('#effcff')
        label(['01', '02', '03'][i - 12], '#ffffff', 324, 250, 247)
        label(['NEON BAY', 'EMBER PORT', 'ION CIRCUIT'][i - 12], '#ffffff', 62, 256, 440)
      })
    block(15, () => {
      fill('#18215a')
      fill('#f72094', 0, 20, 512, 469)
      label('RUSH', '#fefcff', 166, 256, 174)
      label('疾 速', '#fcf7ff', 166, 256, 369)
    })
    // LED scanlines.
    for (let y = 0; y < h; y += 5) fill('rgba(3,9,38,.13)', 0, y, w, 1)
  })
}

function facades() {
  const rand = randomSource(13579)
  return canvasTexture(2048, 2048, (c) => {
    const fills = ['#071027', '#101733', '#041329', '#180f2b', '#091731', '#051329', '#181d3d', '#231238']
    const shades = ['#60efff', '#f5bdff', '#4c9aff', '#bfa3ff', '#96feff', '#d5eaff', '#ffc896', '#fa4acb']
    const rect = (x, y, w, h, col) => {
      c.fillStyle = col
      c.fillRect(x, y, w, h)
    }
    for (let i = 0; i < 8; i++) {
      c.save()
      c.translate((i % 4) * 512, Math.floor(i / 4) * 1024)
      rect(0, 0, 512, 1024, fills[i])
      const rows = [33, 42, 32, 36, 26, 48, 27, 36][i],
        cols = [12, 14, 8, 16, 12, 20, 8, 13][i]
      const gutter = i % 3 ? 6 : 9
      for (let r = 0; r < rows; r++) {
        const y = (r * 1024) / rows,
          hh = 1024 / rows
        const inhabited = rand() < 0.69
        const rowTint = rand() < 0.86 ? shades[i] : shades[Math.floor(rand() * 8)]
        c.globalAlpha = 1
        rect(0, y, 512, hh * 0.14, '#050617')
        if (r % 6 === 0) {
          rect(0, y, 512, 2, '#303968')
          if (i % 2 === 0 && rand() < 0.55) rect(0, y + 2, 512, 4, shades[i])
        }
        for (let j = 0; j < cols; j++) {
          const sx = 504 / cols,
            x = sx * j + 4
          c.globalAlpha = 0.21 + rand() * 0.52
          rect(x, y + hh * 0.18, sx - 2, hh * 0.73, '#202d5e')
          if (rand() < (inhabited ? 0.46 : 0.055)) {
            c.globalAlpha = 0.21 + rand() * 0.79
            const color = rand() > 0.91 ? '#ffe3b1' : rowTint
            rect(x + 2, y + hh * 0.24, sx - gutter, hh * 0.52, color)
            c.globalAlpha *= 0.65
            rect(x + 2, y + hh * 0.27, sx - gutter, 2, '#ffffff')
            if (rand() > 0.6) rect(x + sx * 0.42, y + hh * 0.185, 3, hh * 0.68, '#000724')
          }
        }
      }
      c.globalAlpha = 1
      for (let j = 0; j < 7; j++) {
        const x = Math.round(rand() * 500)
        rect(x, 0, 4 + Math.round(rand() * 7), 1024, '#070c23')
        if (rand() > 0.67) rect(x + 1, 10, 3, 972, shades[i])
      }
      rect(0, 0, 5, 1024, '#273057')
      rect(502, 0, 10, 1024, '#070c23')
      c.restore()
    }
  })
}
function asphalt() {
  const rand = randomSource(7948)
  // Store normalized road lighting, wet distortion noise, and paint coverage
  // in separate channels. The road shader adds the environment reflection.
  const tex = canvasTexture(
    768,
    1536,
    (c, w, h) => {
      const data = c.createImageData(w, h)
      const stripes = Array.from({ length: w }, () => rand() * 2 - 1)
      for (let y = 0; y < h; y++) {
        const t = y / h
        let bit = 0
        const wave = (rand() - 0.5) * 0.55
        for (let x = 0; x < w; x++) {
          const d = x / w,
            i = (y * w + x) * 4,
            dash = (t * 4) % 1,
            lanes = (d * 4) % 1
          const edge = Math.min(d, 1 - d)
          const laneside = Math.min(Math.abs(lanes - 0.27), Math.abs(lanes - 0.73))
          const wear = Math.max(0, 1 - laneside * 10)
          const speck = (rand() - 0.5) * 0.54
          bit = bit * 0.89 + (rand() - 0.5) * 0.22
          const grit = 0.41 + stripes[x] * 0.049 + speck + bit * 0.51 - 0.114 * wear + wave * 0.14
          let paint = 0
          if (Math.abs(lanes - 0.0) < 0.017 && dash < 0.48 && d > 0.1 && d < 0.9) paint = 0.85
          if (Math.abs(edge - 0.052) < 0.005 || Math.abs(edge - 0.063) < 0.0017) paint = 1
          if (edge < 0.041 && (t * 40 + edge * 21) % 1 < 0.51) paint = 0.42
          if ((t * h) % 384 < 3 || y % 768 > 761 || x % 192 < 2) {
            data.data[i] = grit * 134
            paint *= 0.7
          } else data.data[i] = grit * 255
          data.data[i + 1] = (wave + 0.5 + speck * 0.7 + bit) * 255
          data.data[i + 2] = 255 * paint * (0.94 + speck * 0.7)
          data.data[i + 3] = 255
        }
      }
      c.putImageData(data, 0, 0)
    },
    false
  )
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.anisotropy = 8
  return tex
}

export async function createArt() {
  const [art, ...sky] = await Promise.all([posters, midnight, ember, ion].map(image))
  const skies = sky.map((img) => {
    const map = new T.Texture(img)
    map.colorSpace = T.SRGBColorSpace
    map.wrapS = T.MirroredRepeatWrapping
    map.repeat.x = 2
    map.needsUpdate = true
    return map
  })
  const maps = { ...glows(), ads: ads(art), buildings: facades(), surface: asphalt(), skies }
  maps.ads.anisotropy = 4
  maps.buildings.anisotropy = 2
  maps.keep = new Set([...skies, ...Object.values(maps)])
  return maps
}

export function gateTexture(course) {
  return canvasTexture(2048, 256, (ctx, w, h) => {
    ctx.fillStyle = '#06091e'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = course.color
    ctx.fillRect(0, 0, w, 7)
    ctx.fillStyle = course.accent
    ctx.fillRect(0, 246, w, 10)
    ctx.fillStyle = '#f7fdff'
    for (let row = 0; row < 4; row++)
      for (let j = 0; j < 7; j++) {
        if ((row + j) % 2) continue
        ctx.fillRect(17 + j * 55, 18 + row * 55, 55, 55)
        ctx.fillRect(w - 72 - j * 55, 18 + row * 55, 55, 55)
      }
    ctx.textBaseline = 'middle'
    ctx.font = 'italic 1000 168px Arial Black, Arial, sans-serif'
    ctx.fillText('NEON', 486, 135, 522)
    ctx.fillStyle = '#e4ff10'
    ctx.fillText('APEX', 1023, 135, 520)
  })
}
