/*
** ---------------------
** Title: layout.mjs
** Description: The page every admin page is laid out in: the same three
**              panes as the site, with its menu, its keys and its script.
**              Also what a request gets back: a page or a redirect.
** ---------------------
*/
import { randomBytes } from 'node:crypto'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { readSite } from '../content.mjs'
import { ROOT, SITE, dotted } from '../site.mjs'
import { ICONS, brandLink, hotkey, indent, menuRows, menuValue } from '../templates.mjs'
import { escape } from '../text.mjs'

// Every form carries this, and a save without it is refused. Another website
// open in your browser cannot read it, so it cannot write to your files.
export const TOKEN = randomBytes(16).toString('hex')

// Where a folder is in the admin: its list, beside its own form
export const adminHref = folder => `/admin/${folder.path}/`

// Has anything that ends up on the site changed since the last publish?
function waiting() {
  const sent = join(ROOT, '.s92', 'published.json')
  if (!existsSync(sent)) return true

  const since = statSync(sent).mtimeMs
  const newer = (folder, name) => !dotted(name) && statSync(join(ROOT, folder, name)).mtimeMs > since

  return ['content', 'assets', 'root', 'tools']
    .filter(folder => existsSync(join(ROOT, folder)))
    .some(folder => readdirSync(join(ROOT, folder), { recursive: true }).some(name => newer(folder, name)))
}

/*
** Layout
** Description: The third pane holds a form (main), or a page laid out by
**              the site's own templates (article).
** ---------------------
*/
export function layout({ title, here, list = '', crumbs = [], main = '', article = '' }) {
  // The site's own folders in the site's own order, with the same number keys,
  // and how much each holds. Here drafts count too, and an empty folder has
  // its row: it is where you fill it.
  const { folders } = readSite({ drafts: true })

  const row = folder => {
    const mark   = folder.path === here ? ' aria-current="true"' : ''
    const amount = folder.entries ? ` ${menuValue(folder.entries.length)}` : ''
    const keys   = hotkey(folder, folders)

    return `<a class="menu_item" href="${adminHref(folder)}"${keys}${mark}>`
      + `${escape(folder.title)}${amount}</a>`
  }
  const items = menuRows(folders, here, row)
  const brand = brandLink('/admin/about/', `${SITE.name}<span> admin</span>`, folders, here === 'about')

  // The way to start a folder at the top, under the folders there are
  const adding = here === 'folder/new' ? ' aria-current="page"' : ''
  const start  = `<li><a class="menu_item" href="/admin/folder/new"${adding}>+ Folder</a></li>`

  // As on the site: the last part, after the list's title, which ends in the slash
  const crumb      = crumbs.length ? `${list ? '' : '/'}${escape(crumbs.at(-1))}` : 'admin'
  // The foot of the menu, as on the site: the colophon, which is a row there
  // too, and what the admin does besides the folders, each with its icon
  const at      = name => (here === name ? ' aria-current="page"' : '')
  const changes = waiting() ? ' <span class="menu_value">changes</span>' : ''
  const foot    = [
    `<a class="menu_item" href="/admin/colophon/"${at('colophon')}>${ICONS.colophon}Colophon</a>`,
    `<a class="menu_item" href="/admin/settings/"${at('settings')}>${ICONS.settings}Settings</a>`,
    `<a class="menu_item" href="/">${ICONS.site}View the site</a>`,
    `<a class="menu_item" href="/admin/publish/"${at('publish')}>${ICONS.publish}Publish${changes}</a>`,
  ]

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-param" content="token">
    <meta name="csrf-token" content="${TOKEN}">

    <title>${escape(title)} · ${SITE.name} admin</title>

    <script src="/assets/javascript/theme.js"></script>
    <link rel="stylesheet" href="/assets/stylesheets/application.css">
    <style>@import "/admin/admin.css" layer(components);</style>
    <link rel="icon" href="/assets/images/favicon.svg" type="image/svg+xml">

    <script src="/assets/javascript/application.js" type="module"></script>
    <script src="/admin/admin.js" type="module"></script>
  </head>

  <body>
    <div class="app app--admin">
      <nav class="pane pane--menu menu" aria-label="Admin">
        ${brand}

        <ul class="menu_list menu_list--folders" role="list">
${indent(`${items}\n${start}`, 10)}
        </ul>

        <div class="menu_base">
          <ul class="menu_list" role="list">
${indent(foot.map(item => `<li>${item}</li>`).join('\n'), 12)}
          </ul>
        </div>
      </nav>

${indent(list, 6)}

      <main class="pane pane--content">
        <nav class="pane_bar" aria-label="Breadcrumb">
          <p class="crumbs">${crumb}</p>
        </nav>

        <div class="pane_body" id="content" tabindex="-1">
          ${article || `<div class="form">\n            ${main}\n          </div>`}
        </div>
      </main>
    </div>
  </body>
</html>
`
}

// The second pane: a title, how much there is, what can be started (actions),
// and the rows. The rows are the site's own, from templates.mjs, and so is
// a choice that stands with the count (pick).
export function listPane({ title, total, actions, rows, pick }) {
  const count = [`<span class="pane_count">${total}</span>`, pick].filter(Boolean).join('\n')

  return `<section class="pane pane--list" aria-labelledby="list-title">
  <header class="pane_header">
    <h2 class="pane_title" id="list-title">${title}</h2>
${indent(count, 4)}
  </header>

  <nav class="tabs" aria-label="New">
${indent(actions.join('\n'), 4)}
  </nav>

  <ol class="list" role="list">
${rows.map(row => `    <li>\n${indent(row, 6)}\n    </li>`).join('\n')}
  </ol>
</section>`
}

/*
** Answers
** Description: What a request gets back
** ---------------------
*/
export const PLAIN = 'text/plain; charset=utf-8'

// X-Frame-Options: no other website may show the admin inside one of its own
// pages and have you press its buttons there
export const page = (status, body, type = 'text/html; charset=utf-8') => ({
  status,
  body,
  headers: { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY' },
})

export const redirect = to => ({ status: 303, body: '', headers: { Location: to } })
