/*
** ---------------------
** Title: dev.mjs
** Description: A preview on your own machine. Builds the site with drafts
**              into its own folder and serves that, builds again when a
**              file changes, and reloads the page in the browser.
**              The admin (admin.mjs) is served from here too, at /admin/.
**              When a file under tools/ changes, or the site's settings
**              do, the server stops and ./s92 starts it again, so it never
**              runs on old code or under an old name.
** ---------------------
*/
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, sep } from 'node:path'
import { admin } from './admin.mjs'
import { PREVIEW } from './build.mjs'
import { CONTENT, ROOT, dotted } from './site.mjs'

const TYPES = {
  '.html':  'text/html; charset=utf-8',
  '.css':   'text/css; charset=utf-8',
  '.js':    'text/javascript; charset=utf-8',
  '.xml':   'application/xml; charset=utf-8',
  '.txt':   'text/plain; charset=utf-8',
  '.json':  'application/json',
  '.pdf':   'application/pdf',
  '.svg':   'image/svg+xml',
  '.png':   'image/png',
  '.jpg':   'image/jpeg',
  '.jpeg':  'image/jpeg',
  '.webp':  'image/webp',
  '.avif':  'image/avif',
  '.gif':   'image/gif',
  '.woff2': 'font/woff2',
}

// How the Edit button on a previewed page looks: a pill in the corner
const EDIT = [
  'position:fixed', 'right:16px', 'bottom:16px', 'padding:10px 16px', 'border-radius:99px',
  'background:var(--co_ink)', 'color:var(--co_paper)', 'font:500 14px/1 var(--ff_text)',
  'text-decoration:none',
].join(';')

// Added to every previewed page, never to the built site: reload on change, and a way to the admin.
// A preview that went away and came back has started again on new code: that is a change too.
const EXTRAS = `<script>
      const changes = new EventSource('/__reload')
      changes.onmessage = () => location.reload()
      changes.onerror = () => { changes.onopen = () => location.reload() }
      document.body.insertAdjacentHTML('beforeend', '<a href="/admin/edit" style="${EDIT}">Edit</a>')
      // The address at the moment it is pressed: a text can take another's place without a new page
      document.body.lastElementChild.addEventListener('click', event => {
        event.currentTarget.href = '/admin/edit?path=' + encodeURIComponent(location.pathname)
      })
    </script>`

export function dev({ port = 8092 } = {}) {
  const browsers = new Set()

  // Each build runs on its own, so a change to the tools themselves counts too
  const rebuild = () => {
    const words  = [join(ROOT, 's92'), 'build', '--preview']
    const result = spawnSync(process.execPath, words, { stdio: 'inherit' })
    if (result.status === 0) browsers.forEach(browser => browser.write('data: reload\n\n'))
  }

  // Looks at names, sizes and times a few times a second. Plainer than file
  // events, and it works the same on every disk and in every terminal.
  const folders  = ['content', 'example', 'assets', 'root'].filter(folder => existsSync(join(ROOT, folder)))
  const seenAs   = (folder, name) => {
    const { mtimeMs, size } = statSync(join(ROOT, folder, name))
    return `${folder}/${name} ${mtimeMs} ${size}`
  }
  const snapshot = watched => watched
    .flatMap(folder => readdirSync(join(ROOT, folder), { recursive: true })
      .filter(name => !dotted(name))
      .map(name => seenAs(folder, name)))
    .join('\n')

  // What this server loaded once, when it started: its own code, which is
  // the admin's too, and the site's name and address
  const settings = join(CONTENT, 'site.json')
  const loaded   = () => `${snapshot(['tools'])}\n${existsSync(settings) ? statSync(settings).mtimeMs : ''}`

  let seen    = snapshot(folders)
  const start = loaded()

  setInterval(() => {
    // A file that vanishes mid-look is seen in the next round
    let now, code
    try { [now, code] = [snapshot(folders), loaded()] } catch { return }

    // With a change to what it loaded the server stops, and ./s92 starts it
    // again on what is there now (75 says so)
    if (code !== start) {
      console.log('The tools or the settings changed: starting again.')
      process.exit(75)
    }

    if (now !== seen) {
      seen = now
      rebuild()
    }
  }, 300)

  // Only this machine, by one of these two names. A page elsewhere that
  // points a made-up name at this machine is turned away.
  const hosts   = [`127.0.0.1:${port}`, `localhost:${port}`]
  const origins = hosts.map(host => `http://${host}`)

  createServer(async (request, response) => {
    const url  = new URL(request.url, 'http://localhost')
    let path
    try { path = decodeURIComponent(url.pathname) } catch { path = null } // a stray % in the address

    if (path === null) {
      response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' })
      response.end('That is not an address')
      return
    }

    if (!hosts.includes(request.headers.host)) {
      response.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
      response.end('Refused')
      return
    }

    if (path === '/admin' || path.startsWith('/admin/')) {
      // An error in the admin shows as text, and the preview goes on
      let result
      try {
        result = await admin(request, url, origins)
      } catch (error) {
        result = {
          status: 500,
          body: String(error.stack || error),
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        }
      }

      response.writeHead(result.status, result.headers)
      response.end(result.body)
      return
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' })
      response.end('Not allowed')
      return
    }

    if (path === '/__reload') {
      response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' })
      browsers.add(response)
      request.on('close', () => browsers.delete(response))
      return
    }

    // Only what is in the preview's own folder. An address that is a folder shows its index.html.
    let file     = join(PREVIEW, path)
    const inside = file.startsWith(PREVIEW + sep)
    if (inside && existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')

    // A missing address gets the site's own 404 page, as it does on the host
    const found = inside && existsSync(file)
    if (!found) file = join(PREVIEW, '404.html')

    if (!existsSync(file)) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      response.end('Not found')
      return
    }

    const type = TYPES[extname(file)] || 'application/octet-stream'
    const body = type.startsWith('text/html')
      ? readFileSync(file, 'utf8').replace('</body>', `${EXTRAS}\n  </body>`)
      : readFileSync(file)

    response.writeHead(found ? 200 : 404, { 'Content-Type': type, 'Cache-Control': 'no-store' })
    response.end(body)
  }).listen(port, '127.0.0.1', () => {
    console.log(`Preview at http://127.0.0.1:${port}\nAdmin at   http://127.0.0.1:${port}/admin/`)
  })

  rebuild()
}
