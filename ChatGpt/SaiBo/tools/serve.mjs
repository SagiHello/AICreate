import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
const root = new URL('../', import.meta.url)
const types = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  webp: 'image/webp',
  woff2: 'font/woff2',
  svg: 'image/svg+xml',
  mp3: 'audio/mpeg',
}
const port = Number(process.env.PORT || 4173)
http
  .createServer(async (req, res) => {
    try {
      const path = new URL(req.url, 'http://localhost').pathname
      const name = path === '/' ? 'index.html' : path.slice(1)
      if (!/^(index\.html|style\.css|game\.js|assets\/[a-zA-Z0-9_-]+\.(webp|woff2|svg|mp3))$/.test(name))
        throw new Error()
      const data = await readFile(fileURLToPath(new URL(name, root)))
      res.writeHead(200, {
        'Content-Type': types[name.split('.').at(-1)],
        'Content-Length': data.length,
        'Cache-Control': 'no-store',
      })
      res.end(data)
    } catch {
      res.writeHead(404)
      res.end('Not found')
    }
  })
  .listen(port, '127.0.0.1', () => console.log('NEON APEX  http://127.0.0.1:' + port))
