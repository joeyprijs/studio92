/*
** ---------------------
** Title: layout.mjs
** Description: The page every admin page is laid out in: the same three
**              panes as the site, with its menu, its keys and its script.
**              Also what a request gets back: a page or a redirect.
** ---------------------
*/
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join, sep } from 'node:path'
import { readSite } from '../content.mjs'
import { CONTENT, ROOT, SITE, dotted } from '../site.mjs'
import { ICONS, brandLink, hotkey, indent, menuRows, menuValue, searchBox } from '../templates.mjs'
import { escape } from '../text.mjs'

// Every form carries this, and a save without it is refused. Another website
// open in your browser cannot read it, so it cannot write to your files.
export const TOKEN = randomBytes(16).toString('hex')

// The admin's search box finds drafts too, and leads to forms. Its foot adds the admin's keys.
const ADMIN_SEARCH = {
  index: '/admin/search.json',
  more: ['<span><kbd>N</kbd> New entry</span>', '<span><kbd data-save-key>Ctrl S</kbd> Save</span>',
    '<span><kbd>Alt</kbd> <kbd>↑</kbd> <kbd>↓</kbd> Move a folder</span>'].join('\n'),
}

// Where a folder is in the admin: its list, beside its own form
export const adminHref = folder => `/admin/${folder.path}/`

// What changed since the last publish: the files under content/, by their
// path there, without drafts (which stay here) and hidden files. A change to
// the site's own code (assets, root, tools) is one more, named "code".
// Where content/ keeps a history, which every publish saves, the changes are
// what it has not saved: a file saved again as it was is not one. Elsewhere
// they are the files saved since the last publish.
export function edits() {
  const sent  = join(ROOT, '.s92', 'published.json')
  const since = existsSync(sent) ? statSync(sent).mtimeMs : 0
  const kept  = name => !name.split(/[\\/]/).some(part => dotted(part) || part.startsWith('_'))

  const changed = folder => readdirSync(join(ROOT, folder), { recursive: true })
    .filter(kept)
    .filter(name => statSync(join(ROOT, folder, name)).isFile())
    .filter(name => statSync(join(ROOT, folder, name)).mtimeMs > since)

  const own  = existsSync(join(CONTENT, '.git')) ? unsaved().filter(kept)
    : existsSync(CONTENT) ? changed('content').map(name => name.split(sep).join('/'))
    : []
  const code = ['assets', 'root', 'tools']
    .some(folder => existsSync(join(ROOT, folder)) && changed(folder).length)

  return [...own, ...code ? ['code'] : []]
}

// The files in content/ that its history has not saved: changed, new or gone.
// A file that moved is named where it is now.
function unsaved() {
  const status = spawnSync('git', ['-C', CONTENT, 'status', '--porcelain', '-uall'], { encoding: 'utf8' })

  return status.stdout.split('\n').filter(Boolean)
    .map(line => line.slice(3).split(' -> ').at(-1).replace(/^"|"$/g, ''))
}

/*
** Layout
** Description: The third pane holds a form (main), or a page laid out by
**              the site's own templates (article). Its bar says where it
**              is (crumbs) and holds the page's buttons (tools).
**              A folder's row in the menu can be dragged to another place
**              among the folders beside it (admin.js).
** ---------------------
*/
export function layout({ title, here, list = '', crumbs = [], tools = '', main = '', article = '' }) {
  // The site's own folders in the site's own order, with the same number keys,
  // and how much each holds. Here drafts count too, and an empty folder has
  // its row: it is where you fill it.
  const { folders } = readSite({ drafts: true })

  const row = folder => {
    const mark   = folder.path === here ? ' aria-current="true"' : ''
    const amount = folder.entries ? ` ${menuValue(folder.entries.length)}` : ''
    const keys   = hotkey(folder, folders)

    return `<a class="menu_item" href="${adminHref(folder)}" data-folder="${folder.path}"${keys}${mark}>`
      + `${escape(folder.title)}${amount}</a>`
  }
  const items = menuRows(folders, here, row)
  const brand = brandLink('/admin/about/', `${SITE.name}<span> admin</span>`, folders, here === 'about')

  // The way to start a folder at the top, under the folders there are
  const adding = here === 'folder/new' ? ' aria-current="page"' : ''
  const start  = `<li><a class="menu_item" href="/admin/folder/new"${adding}>+ Folder</a></li>`

  // As on the site: the last part, after the list's title, which ends in the slash
  const crumb      = crumbs.length ? `${list ? '' : '/'}${escape(crumbs.at(-1))}` : 'admin'
  // The foot of the menu, as on the site: search, the colophon, which is a
  // row there too, and what the admin does besides the folders, each with
  // its icon. Publish says how many changes wait for it.
  const at      = name => (here === name ? ' aria-current="page"' : '')
  const waiting = edits().length
  const changes = waiting ? ` <span class="menu_value menu_value--waiting">${waiting}</span>` : ''
  const foot    = [
    `<button class="menu_item menu_search" type="button" data-search hidden>${ICONS.search}Search</button>`,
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
    <script>document.documentElement.classList.add('scripted')</script>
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
        <div class="pane_bar">
          <nav class="crumbs" aria-label="Breadcrumb">${crumb}</nav>${tools && `
          <div class="pane_tools">
${indent(tools, 12)}
          </div>`}
        </div>

        <div class="pane_body" id="content" tabindex="-1">
          ${article || `<div class="form">\n            ${main}\n          </div>`}
        </div>
      </main>
    </div>

${indent(searchBox(folders.length + 1, ADMIN_SEARCH), 4)}
  </body>
</html>
`
}

// The second pane: a title, how much there is, what can be started (actions),
// and the rows. The rows are the site's own, from templates.mjs, and so is
// a choice that stands with the count (pick). Without rows it says so.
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

  ${rows.length ? `<ol class="list" role="list">
${rows.map(row => `    <li>\n${indent(row, 6)}\n    </li>`).join('\n')}
  </ol>` : '<p class="list_empty">Nothing here yet. + Entry, or N, starts the first.</p>'}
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
