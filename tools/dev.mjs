/*
** ---------------------
** Title: dev.mjs
** Description: A preview on your own machine. Builds the site with drafts
**              into its own folder and serves that, builds again when a
**              file changes, and reloads the page in the browser.
** ---------------------
*/
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { ROOT } from './content.mjs'
import { PREVIEW } from './build.mjs'

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif',
}

const RELOAD = `<script>new EventSource('/__reload').onmessage = () => location.reload()</script>`

export function dev({ port = 8092 } = {}) {
  const browsers = new Set()

  // Each build runs on its own, so a change to the tools themselves counts too
  const rebuild = () => {
    const result = spawnSync(process.execPath, [join(ROOT, 's92'), 'build', '--preview'], { stdio: 'inherit' })
    if (result.status === 0) browsers.forEach(browser => browser.write('data: reload\n\n'))
  }

  // Looks at names, sizes and times a few times a second. Plainer than file
  // events, and it works the same on every disk and in every terminal.
  const folders  = ['content', 'example', 'assets', 'root', 'tools'].filter(folder => existsSync(join(ROOT, folder)))
  const hidden   = name => name.split('/').some(part => part.startsWith('.'))
  const snapshot = () => folders.flatMap(folder => readdirSync(join(ROOT, folder), { recursive: true }).filter(name => !hidden(name)).map(name => {
    const { mtimeMs, size } = statSync(join(ROOT, folder, name))
    return `${folder}/${name} ${mtimeMs} ${size}`
  })).join('\n')

  let seen = snapshot()

  setInterval(() => {
    let now
    try { now = snapshot() } catch { return } // a file vanished mid-look: next round

    if (now !== seen) {
      seen = now
      rebuild()
    }
  }, 300)

  createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)

    if (path === '/__reload') {
      response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' })
      browsers.add(response)
      request.on('close', () => browsers.delete(response))
      return
    }

    let file = join(PREVIEW, path)
    if (file.startsWith(PREVIEW) && existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')

    // A missing address gets the site's own 404 page, as it does on the host
    const found = file.startsWith(PREVIEW) && existsSync(file)
    if (!found) file = join(PREVIEW, '404.html')

    if (!existsSync(file)) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      response.end('Not found')
      return
    }

    const type = TYPES[extname(file)] || 'application/octet-stream'
    const body = type.startsWith('text/html') ? readFileSync(file, 'utf8').replace('</body>', `${RELOAD}\n  </body>`) : readFileSync(file)

    response.writeHead(found ? 200 : 404, { 'Content-Type': type, 'Cache-Control': 'no-store' })
    response.end(body)
  }).listen(port, '127.0.0.1', () => console.log(`Preview at http://127.0.0.1:${port}`))

  rebuild()
}
