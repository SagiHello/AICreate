import { build } from 'esbuild'
import { readFile, writeFile, copyFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'

const project = fileURLToPath(new URL('../', import.meta.url))
const out = resolve(process.argv[2])
const source = (file) => join(project, file)
const dest = (file) => join(out, file)
await mkdir(dest('assets'), { recursive: true })
const files = [
  'afterburn.mp3',
  'icon.svg',
  'ignition.webp',
  'rajdhani-700.woff2',
  'Rajdhani-LICENSE.txt',
  'three-LICENSE.txt',
]
for (const item of files) await copyFile(source('assets/' + item), dest('assets/' + item))
const html = await readFile(source('index.html'), 'utf8')
await writeFile(dest('index.html'), html)

// Android owns the entire viewport, with no browser toolbar. Older WebViews
// don't understand dvh or inset. Expand the shorthand before minification.
const css = (
  (await readFile(source('style.css'), 'utf8')) +
  '\n' +
  (await readFile(source('android/web/native.css'), 'utf8'))
)
  .replaceAll('dvh', 'vh')
  .replace(/\binset:\s*([^;{}]+);/g, (_, value) => {
    const [t, r = t, b = t, l = r] = value.trim().split(/\s+/)
    return 'top:' + t + ';right:' + r + ';bottom:' + b + ';left:' + l + ';'
  })
await writeFile(dest('style.css'), css)
await build({
  absWorkingDir: project,
  entryPoints: ['android/web/entry.js'],
  bundle: true,
  outfile: dest('game.js'),
  platform: 'browser',
  format: 'iife',
  target: 'chrome80',
  minify: true,
  charset: 'utf8',
  legalComments: 'inline',
  loader: { '.webp': 'dataurl' },
  banner: { js: '/* NEON APEX / Android | Three.js MIT | see assets/three-LICENSE.txt */' },
})
