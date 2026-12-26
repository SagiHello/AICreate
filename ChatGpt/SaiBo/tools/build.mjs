import { build } from 'esbuild'
import { copyFile, mkdir, writeFile, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
await mkdir('assets', { recursive: true })
for (const [source, target] of [
  ['three/LICENSE', 'three-LICENSE.txt'],
  ['@fontsource/rajdhani/LICENSE', 'Rajdhani-LICENSE.txt'],
  ['@fontsource/rajdhani/files/rajdhani-latin-700-normal.woff2', 'rajdhani-700.woff2'],
])
  await copyFile('node_modules/' + source, 'assets/' + target)

// WebGL in a file: page can't upload file: textures on several browsers.
// Keep the images local and inline just the GPU textures for this offline build.
await build({
  entryPoints: ['src/main.js'],
  outfile: 'game.js',
  platform: 'browser',
  format: 'iife',
  target: ['chrome99', 'firefox100', 'safari15.4'],
  legalComments: 'inline',
  bundle: true,
  minify: true,
  charset: 'utf8',
  banner: { js: '/* NEON APEX / 霓虹疾速  |  source: src/  |  Three.js MIT: assets/three-LICENSE.txt */' },
  loader: { '.webp': 'dataurl' },
  logLevel: 'info',
})

// Make a portable single file for local distribution if requested.
if (process.argv.includes('--portable')) {
  const dir = '.artifacts'
  await mkdir(dir, { recursive: true })
  const encoding = async (name, mime) =>
    'data:' + mime + ';base64,' + (await readFile(name)).toString('base64')
  let css = await readFile('style.css', 'utf8')
  let html = await readFile('index.html', 'utf8')
  for (const [file, mime] of [
    ['ignition.webp', 'image/webp'],
    ['rajdhani-700.woff2', 'font/woff2'],
    ['afterburn.mp3', 'audio/mpeg'],
    ['icon.svg', 'image/svg+xml'],
  ]) {
    const name = 'assets/' + file
    if (!html.includes(name) && !css.includes(name)) continue
    const url = await encoding(name, mime)
    html = html.replaceAll(name, url)
    css = css.replaceAll(name, url)
  }
  const script = (await readFile('game.js', 'utf8')).replace(/<\/script/gi, '<\\/script')
  const licenses = await Promise.all(
    ['three-LICENSE.txt', 'Rajdhani-LICENSE.txt'].map((f) => readFile('assets/' + f, 'utf8'))
  )
  html = html
    .replace(
      /<link rel="stylesheet" href="style\.css(?:\?v=[\d.]+)?"\s*\/?\s*>/,
      () => '<style>' + css + '</style>'
    )
    .replace(
      /<script src="game\.js(?:\?v=[\d.]+)?" defer><\/script>/,
      () => '<script>' + script + '</script>'
    )
    .replace('</html>', () => '<!--\n' + licenses.join('\n') + '\n-->\n</html>')
  if (/src="game\.js|href="style\.css|(?:url\(['"]|src=")assets\//.test(html))
    throw new Error('Incomplete portable build')
  await writeFile(dir + '/Neon-Apex.html', html)
  console.log('Portable copy: ' + dir + '/Neon-Apex.html')
}
