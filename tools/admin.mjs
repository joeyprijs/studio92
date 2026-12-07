/*
** ---------------------
** Title: admin.mjs
** Description: The admin: pages with forms that write the files in content/.
**              It lives inside ./s92 dev, at /admin/, on this machine only.
**              Nothing here is ever built into the site.
** ---------------------
*/
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { CONTENT, ROOT, escape, files, hostOf, parseBookmarks, read, readNotebook, readWork, slugify, unmarked, write } from './content.mjs'
import { SITE } from './templates.mjs'

// Every form carries this, and a save without it is refused. Another website
// open in your browser cannot read it, so it cannot write to your files.
const TOKEN = randomBytes(16).toString('hex')

const SECTIONS = [['notebook', 'Notebook'], ['work', 'Work'], ['bookmarks', 'Bookmarks'], ['about', 'About']]
const KINDS    = { text: 'Text', quote: 'Quote', link: 'Link', photo: 'Photo' }
const MONTHS   = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DOMAIN   = new URL(SITE.url).hostname
const MARKDOWN = 'Markdown: **bold**, *italic*, [a link](address), ## a heading, - a list'
const COMPACT  = 'Markdown: **bold**, *italic*, [a link](address)'

/*
** Helpers
** ---------------------
*/
const today = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const day = iso => `${Number(iso.slice(8))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`

const hidden = fields => Object.entries({ token: TOKEN, ...fields }).map(([name, value]) => `<input type="hidden" name="${name}" value="${escape(value)}">`).join('\n  ')

const hint = text => (text ? `\n  <span class="field_hint">${text}</span>` : '')

const field = (label, name, value = '', extra = '', help = '') => `<label class="field">
  <span class="field_label">${label}</span>
  <input class="field_input" name="${name}" value="${escape(value ?? '')}" ${extra}>${hint(help)}
</label>`

// The line break after the opening tag keeps a first empty line of the text
const area = (label, name, value = '', extra = '', help = '', modifier = '') => `<label class="field">
  <span class="field_label">${label}</span>
  <textarea class="field_input field_input--text ${modifier}" name="${name}" ${extra}>
${escape(value ?? '')}</textarea>${hint(help)}
</label>`

// A text written in Markdown. It is a plain text box, which admin.js turns
// into House, the Markdown editor. If that script cannot load, the text box
// still works. A short text gets the compact editor: bold, italic and link.
const editor = (label, name, value = '', { folder = 'notebook', rows = 18, compact = false, extra = '' } = {}) => `<div class="field">
  <label class="field_label" for="${name}">${label}</label>
  <textarea class="field_input field_input--text" id="${name}" name="${name}" rows="${rows}" data-house="${folder}"${compact ? ' data-house-tools="bold italic link"' : ''} ${extra}>
${escape(value ?? '')}</textarea>${hint(compact ? COMPACT : MARKDOWN)}
</div>`

const check = (label, name, checked, extra = '') => `<label class="field field--check">
  <input type="checkbox" name="${name}"${checked ? ' checked' : ''} ${extra}>
  <span>${label}</span>
</label>`

const notice = (text, kind = 'done') => `<p class="notice notice--${kind}" role="status">${text}</p>`

const run = (...words) => spawnSync(process.execPath, [join(ROOT, 's92'), ...words], { encoding: 'utf8', timeout: 300000 })

const trimmed = (form, name) => (form.get(name) || '').trim()

// What "Saved" means for the site: a draft stays here, anything else waits for a publish
const saved = (isDraft, view) => notice(`${isDraft
  ? 'Saved as a draft.'
  : 'Saved here. It is not on the site until you <a href="/admin/publish/">publish</a>.'} <a href="${view}">View it in the preview</a>`)

// Has anything that ends up on the site changed since the last publish?
function waiting() {
  const sent = join(ROOT, '.s92', 'published.json')
  if (!existsSync(sent)) return true

  const since = statSync(sent).mtimeMs

  return ['content', 'assets', 'root', 'tools'].some(folder => existsSync(join(ROOT, folder)) && readdirSync(join(ROOT, folder), { recursive: true })
    .some(name => !name.split('/').some(part => part.startsWith('.')) && statSync(join(ROOT, folder, name)).mtimeMs > since))
}

/*
** Layout
** Description: The same three panes as the site: sections, a list, a form
** ---------------------
*/
function layout({ title, section, list = '', crumbs = [], main }) {
  const items = SECTIONS.map(([id, label]) => `<li><a class="menu_item" href="/admin/${id}/"${id === section ? ' aria-current="true"' : ''}>${label}</a></li>`).join('\n          ')
  const trail = ['admin', ...crumbs].map(crumb => `<li>${escape(crumb)}</li>`).join('')

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="token" content="${TOKEN}">
    <meta name="csrf-param" content="token">
    <meta name="csrf-token" content="${TOKEN}">

    <title>${escape(title)} · ${SITE.name} admin</title>

    <script src="/assets/javascript/theme.js"></script>
    <link rel="stylesheet" href="/assets/stylesheets/application.css">
    <link rel="stylesheet" href="/admin/admin.css">
    <link rel="icon" href="/assets/images/favicon.svg" type="image/svg+xml">

    <script src="/admin/admin.js" type="module"></script>
  </head>

  <body>
    <div class="app app--admin">
      <nav class="pane pane--menu menu" aria-label="Admin">
        <a class="menu_brand" href="/admin/">${SITE.name}<span> admin</span></a>

        <ul class="menu_list" role="list">
          ${items}
        </ul>

        <a class="menu_item menu_feed" href="/">View the site</a>
        <a class="menu_item" href="/admin/publish/"${section === 'publish' ? ' aria-current="page"' : ''}>Publish${waiting() ? ' <span class="menu_value">changes</span>' : ''}</a>
      </nav>

      ${list}

      <main class="pane pane--content">
        <nav class="pane_bar" aria-label="Breadcrumb">
          <ol class="crumbs" role="list">${trail}</ol>
        </nav>

        <div class="pane_body" id="content" tabindex="-1">
          <div class="form">
            ${main}
          </div>
        </div>
      </main>
    </div>
  </body>
</html>
`
}

function listPane({ title, total, actions, rows }) {
  return `<section class="pane pane--list" aria-labelledby="list-title">
        <header class="pane_header">
          <h2 class="pane_title" id="list-title">${title}</h2>
          <span class="pane_count">${total}</span>
        </header>

        <nav class="chips" aria-label="New">
          ${actions}
        </nav>

        <ol class="list" role="list">
          ${rows}
        </ol>
      </section>`
}

const deleteForm = (action, fields, what) => `<form class="form_delete" method="post" action="${action}">
  ${hidden(fields)}
  ${check(`Yes, delete this ${what}`, 'sure', false, 'required')}
  <button class="button button--danger" type="submit">Delete</button>
</form>`

// The lines that decide the file's name: a first field (a date, a place in
// the list), the address and the draft box. Under the address is the link
// the entry will get, filled in as you type.
const details = (first, values, base, fallback) => `<fieldset class="form_details">
  <legend class="form_kind">Details</legend>
  ${first}
  <label class="field">
    <span class="field_label">Address</span>
    <input class="field_input" name="slug" value="${escape(values.slug ?? '')}" placeholder="made from the title">
    <span class="field_hint form_address" data-address="${DOMAIN}${base}" data-fallback="${fallback}"></span>
  </label>
  ${check('Draft: keep it out of the published site', 'draft', values.draft)}
</fieldset>`

/*
** Notebook
** ---------------------
*/
function notebookList(current) {
  const entries = readNotebook({ drafts: true })

  return listPane({
    title: 'Notebook',
    total: `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`,
    actions: Object.entries(KINDS).map(([kind, label]) => `<a class="chip" href="/admin/notebook/new?kind=${kind}">+ ${label}</a>`).join('\n          '),
    rows: entries.map(entry => `<li>
            <a class="list_row" href="/admin/notebook/edit?file=${encodeURIComponent(entry.file)}"${entry.file === current ? ' aria-current="page"' : ''}>
              <span class="list_kind">${entry.draft ? 'Draft · ' : ''}${KINDS[entry.kind]}</span>
              <span class="list_title">${escape(entry.title)}</span>
              <span class="list_sub">${escape(entry.sub)}</span>
              <time class="list_meta" datetime="${entry.date}">${day(entry.date)}</time>
            </a>
          </li>`).join('\n          '),
  })
}

function notebookFields(kind, values) {
  if (kind === 'quote') {
    return [editor('Quote, without quote marks', 'body', values.body, { rows: 6, compact: true, extra: 'required autofocus' }), field('By', 'by', values.by), field('Source', 'source', values.source)]
  }

  if (kind === 'link') {
    return [
      field('Address', 'url', values.url, 'type="url" required placeholder="https://" autofocus'),
      field('Title', 'title', values.title, 'placeholder="left empty, the address is used"'),
      editor('Your note', 'body', values.body, { rows: 6 }),
    ]
  }

  if (kind === 'photo') {
    return [
      field('Title', 'title', values.title, 'autofocus'),
      `<div class="field">
  <span class="field_label">Picture</span>
  <span class="field_row">
    <input class="field_input" name="image" value="${escape(values.image || '')}" placeholder="harbour.jpg" aria-label="Picture file name">
    <label class="button">Choose a file<input class="visibility--visually-hidden" type="file" accept="image/*" data-upload="notebook" data-fill="image"></label>
  </span>
  <img class="form_picture" data-preview alt=""${values.image ? ` src="/notebook/${escape(values.image)}"` : ' hidden'}>
</div>`,
      field('What the picture shows', 'alt', values.alt, '', 'Read out to people who cannot see the picture'),
      editor('Caption', 'body', values.body, { rows: 4, compact: true }),
    ]
  }

  return [
    field('Title', 'title', values.title, 'required autofocus'),
    field('Lede', 'lede', values.lede, '', 'The line under the title'),
    editor('Text', 'body', values.body),
  ]
}

// One page for a new entry, an existing one, and one that could not be saved
function notebookPage({ entry, kind, values, said = '', status = 200 }) {
  const file = entry ? entry.file : ''

  return page(status, layout({
    title: entry ? entry.title : `New ${KINDS[kind].toLowerCase()}`,
    section: 'notebook',
    list: notebookList(file),
    crumbs: ['notebook', file || 'new'],
    main: `${said}
<form method="post" action="/admin/notebook/save">
  ${hidden({ original: file, kind })}
  <p class="form_kind">${KINDS[kind]}${entry ? '' : ' · new'}</p>

  ${notebookFields(kind, values).join('\n  ')}

  ${details(field('Date', 'date', values.date, 'type="date" required'), values, '/notebook/', kind)}

  <p class="form_actions">
    <button class="button button--primary" type="submit">Save</button>
    ${entry ? `<a class="button" href="/notebook/${entry.slug}/">View</a>` : ''}
  </p>
</form>
${entry ? deleteForm('/admin/notebook/delete', { file }, 'entry') : ''}`,
  }))
}

function notebookForm(url) {
  const file  = url.searchParams.get('file') || ''
  const entry = file && readNotebook({ drafts: true }).find(candidate => candidate.file === file)

  if (file && !entry) return page(404, layout({ title: 'Not found', section: 'notebook', list: notebookList(), crumbs: ['notebook'], main: notice('That entry does not exist (any more).', 'problem') }))

  if (entry) {
    const { head, body } = read('notebook', `${file}.md`)

    return notebookPage({
      entry, kind: entry.kind,
      values: { ...head, body, date: entry.date, slug: entry.slug, draft: entry.draft },
      said: url.searchParams.has('saved') ? saved(entry.draft, `/notebook/${entry.slug}/`) : '',
    })
  }

  // A new entry can arrive filled in, from a link or a bookmark-bar button
  const kind   = url.searchParams.get('kind') in KINDS ? url.searchParams.get('kind') : 'text'
  const values = { date: today() }
  for (const name of ['title', 'url', 'by', 'source', 'body']) values[name] = url.searchParams.get(name) || ''

  return notebookPage({ kind, values })
}

function notebookSave(form) {
  const entries  = readNotebook({ drafts: true })
  const original = form.get('original') || ''
  const entry    = entries.find(candidate => candidate.file === original)
  const kind     = form.get('kind') in KINDS ? form.get('kind') : 'text'
  const body     = form.get('body') || ''
  const date     = /^\d{4}-\d{2}-\d{2}$/.test(form.get('date') || '') ? form.get('date') : today()
  const slug     = slugify(form.get('slug') || form.get('title') || body.split(/\s+/).slice(0, 5).join(' ')) || kind
  const stem     = `${form.has('draft') ? '_' : ''}${date}-${slug}`

  // Whatever goes wrong, the form comes back with what was typed
  const back = text => notebookPage({ entry, kind, values: { ...Object.fromEntries(form), draft: form.has('draft') }, said: notice(text, 'problem'), status: 400 })

  if (original && !entry) return back('The entry you were editing is gone, so this was not saved. Save it again to keep it as a new entry.')
  if (entries.some(candidate => candidate.slug === slug && candidate.file !== original)) return back(`Not saved: another entry already has the address /notebook/${escape(slug)}/. Change the address under Details.`)

  // Start from the lines the file already has, so ones the form does not know are kept
  const head = entry ? read('notebook', `${original}.md`).head : {}
  const set  = (name, always = false) => {
    if (trimmed(form, name) || always) head[name] = trimmed(form, name)
    else delete head[name]
  }

  if (kind === 'text')  { set('title'); set('lede') }
  if (kind === 'quote') { set('by', true); set('source') }
  if (kind === 'link')  { set('title'); set('url', true) }
  if (kind === 'photo') { set('title'); set('image', true); set('alt') }

  write(['notebook', `${stem}.md`], head, body)
  if (entry && original !== stem) rmSync(join(CONTENT, 'notebook', `${original}.md`))

  return redirect(`/admin/notebook/edit?file=${encodeURIComponent(stem)}&saved`)
}

/*
** Work
** ---------------------
*/
const workOrder = file => Number(file.match(/^_?(\d+)-/)?.[1] || 0)

function workList(current) {
  const projects = readWork({ drafts: true })

  return listPane({
    title: 'Work',
    total: `${projects.length} ${projects.length === 1 ? 'project' : 'projects'}`,
    actions: '<a class="chip" href="/admin/work/new">+ Project</a>',
    rows: projects.map(project => `<li>
            <a class="list_row" href="/admin/work/edit?file=${encodeURIComponent(project.file)}"${project.file === current ? ' aria-current="page"' : ''}>
              ${project.draft ? '<span class="list_kind">Draft</span>' : ''}
              <span class="list_title">${escape(project.title)}</span>
              <span class="list_sub">${escape(project.sub)}</span>
            </a>
          </li>`).join('\n          '),
  })
}

function workPage({ project, values, said = '', status = 200 }) {
  const file = project ? project.file : ''

  return page(status, layout({
    title: project ? project.title : 'New project',
    section: 'work',
    list: workList(file),
    crumbs: ['work', file || 'new'],
    main: `${said}
<form method="post" action="/admin/work/save">
  ${hidden({ original: file })}
  <p class="form_kind">Project${project ? '' : ' · new'}</p>

  ${field('Title', 'title', values.title, 'required autofocus')}
  ${field('Lede', 'lede', values.lede, '', 'One line on what it is')}
  ${editor('Text', 'body', values.body, { folder: 'work' })}

  ${details(field('Place in the list', 'order', values.order, 'type="number" min="1" required'), values, '/work/', 'project')}

  <p class="form_actions">
    <button class="button button--primary" type="submit">Save</button>
    ${project ? `<a class="button" href="/work/${project.slug}/">View</a>` : ''}
  </p>
</form>
${project ? deleteForm('/admin/work/delete', { file }, 'project') : ''}`,
  }))
}

function workForm(url) {
  const projects = readWork({ drafts: true })
  const file     = url.searchParams.get('file') || ''
  const project  = file && projects.find(candidate => candidate.file === file)

  if (file && !project) return page(404, layout({ title: 'Not found', section: 'work', list: workList(), crumbs: ['work'], main: notice('That project does not exist (any more).', 'problem') }))

  const next = Math.max(0, ...projects.map(candidate => workOrder(candidate.file))) + 1
  if (!project) return workPage({ values: { order: next } })

  const { head, body } = read('work', `${file}.md`)

  return workPage({
    project,
    values: { ...head, body, order: workOrder(file) || next, slug: project.slug, draft: project.draft },
    said: url.searchParams.has('saved') ? saved(project.draft, `/work/${project.slug}/`) : '',
  })
}

function workSave(form) {
  const projects = readWork({ drafts: true })
  const original = form.get('original') || ''
  const project  = projects.find(candidate => candidate.file === original)
  const slug     = slugify(form.get('slug') || form.get('title') || '') || 'project'
  const order    = String(Math.max(1, parseInt(form.get('order'), 10) || 1)).padStart(2, '0')
  const stem     = `${form.has('draft') ? '_' : ''}${order}-${slug}`

  const back = text => workPage({ project, values: { ...Object.fromEntries(form), draft: form.has('draft') }, said: notice(text, 'problem'), status: 400 })

  if (original && !project) return back('The project you were editing is gone, so this was not saved. Save it again to keep it as a new project.')
  if (projects.some(candidate => candidate.slug === slug && candidate.file !== original)) return back(`Not saved: another project already has the address /work/${escape(slug)}/. Change the address under Details.`)

  const head = project ? read('work', `${original}.md`).head : {}
  for (const name of ['title', 'lede']) {
    if (trimmed(form, name)) head[name] = trimmed(form, name)
    else delete head[name]
  }

  write(['work', `${stem}.md`], head, form.get('body') || '')
  if (project && original !== stem) rmSync(join(CONTENT, 'work', `${original}.md`))

  return redirect(`/admin/work/edit?file=${encodeURIComponent(stem)}&saved`)
}

// Shared by the notebook and work: the file has to be one of the listed ones
function remove(section, form) {
  const file = form.get('file') || ''

  if (!form.has('sure') || !files(section).includes(`${file}.md`)) return page(400, layout({ title: 'Not deleted', section, crumbs: [section], main: notice('Nothing was deleted.', 'problem') }))

  rmSync(join(CONTENT, section, `${file}.md`))
  return redirect(`/admin/${section}/?deleted`)
}

/*
** Bookmarks
** Description: One file. Every change touches only the lines of the
**              bookmark it is about, so the rest of the file stays as
**              you wrote it.
** ---------------------
*/
const bookmarksFile = () => join(CONTENT, 'bookmarks.md')
const bookmarksText = () => (existsSync(bookmarksFile()) ? readFileSync(bookmarksFile(), 'utf8').replace(/\r\n/g, '\n') : '')

const bookmarkLines = ({ title, url, note }) => [
  `- [${title.replace(/[[\]]/g, '')}](${url.replace(/\(/g, '%28').replace(/\)/g, '%29')})`,
  ...(note ? [`  ${note.replace(/\s*\n\s*/g, ' ')}`] : []),
]

export function addBookmark(text, { folder, ...bookmark }) {
  const lines = text.trimEnd().split('\n')
  const start = lines.findIndex(line => /^##\s+/.test(line) && slugify(line.replace(/^##\s+/, '')) === slugify(folder))

  // A folder that is not there yet is started at the end
  if (start === -1) return `${[...lines, '', `## ${folder}`, '', ...bookmarkLines(bookmark)].join('\n').trim()}\n`

  let end = lines.findIndex((line, index) => index > start && /^##\s+/.test(line))
  if (end === -1) end = lines.length
  while (end > start + 1 && !lines[end - 1].trim()) end--

  lines.splice(end, 0, ...(end === start + 1 ? [''] : []), ...bookmarkLines(bookmark))
  return `${lines.join('\n')}\n`
}

function replaceBookmark(text, link, bookmark) {
  const lines = text.split('\n')
  lines.splice(link.from, link.to - link.from + 1, ...(bookmark ? bookmarkLines(bookmark) : []))
  return `${lines.join('\n').trimEnd()}\n`
}

function bookmarksList(current) {
  const folders = parseBookmarks(bookmarksText())
  const total   = folders.reduce((sum, folder) => sum + folder.links.length, 0)

  return listPane({
    title: 'Bookmarks',
    total: `${total} ${total === 1 ? 'link' : 'links'}`,
    actions: `<a class="chip" href="/admin/bookmarks/new${current ? `?folder=${current}` : ''}">+ Bookmark</a>\n          <a class="chip" href="/admin/bookmarks/file">The whole file</a>`,
    rows: folders.map(folder => `<li>
            <a class="list_row" href="/admin/bookmarks/?folder=${folder.id}"${folder.id === current ? ' aria-current="page"' : ''}>
              <span class="list_title">${escape(folder.title)}</span>
              <span class="list_meta">${folder.links.length}</span>
            </a>
          </li>`).join('\n          '),
  })
}

// A folder: its bookmarks, each one a link to its form
function bookmarksPage(url) {
  const folders = parseBookmarks(bookmarksText())
  const folder  = folders.find(candidate => candidate.id === url.searchParams.get('folder')) || folders[0]
  const said    = ['added', 'saved', 'deleted'].filter(word => url.searchParams.has(word)).map(word => notice(`${word[0].toUpperCase()}${word.slice(1)}. <a href="/bookmarks/">View the bookmarks in the preview</a>`)).join('')

  return page(200, layout({
    title: folder ? folder.title : 'Bookmarks',
    section: 'bookmarks',
    list: bookmarksList(folder?.id),
    crumbs: ['bookmarks', ...(folder ? [folder.id] : [])],
    main: `${said}
<div class="form_head">
  <p class="form_kind">${folder ? escape(folder.title) : 'Bookmarks'}</p>
  <a class="button" href="/admin/bookmarks/new${folder ? `?folder=${folder.id}` : ''}">+ New bookmark</a>
</div>
${folder && folder.links.length ? `<ol class="list list--plain" role="list">
  ${folder.links.map((link, index) => `<li>
    <a class="list_row" href="/admin/bookmarks/edit?folder=${folder.id}&index=${index}">
      <span class="list_title">${escape(link.title)}</span>
      <span class="list_sub">${escape(unmarked(link.note))}</span>
      <span class="list_meta">${escape(link.host)}</span>
    </a>
  </li>`).join('\n  ')}
</ol>` : `<p>${folder ? 'This folder is empty.' : 'No bookmarks yet.'}</p>`}`,
  }))
}

function bookmarkPage({ folders, folder, index, values, said = '', status = 200 }) {
  const editing = index !== undefined

  return page(status, layout({
    title: editing ? values.title || 'Bookmark' : 'New bookmark',
    section: 'bookmarks',
    list: bookmarksList(folder?.id),
    crumbs: ['bookmarks', ...(folder ? [folder.id] : []), editing ? 'edit' : 'new'],
    main: `${said}
<form method="post" action="/admin/bookmarks/${editing ? 'update' : 'add'}">
  ${hidden(editing ? { from: folder.id, index, was: values.was } : {})}
  <p class="form_kind">Bookmark${editing ? '' : ' · new'}</p>

  ${field('Address', 'url', values.url, 'type="url" required placeholder="https://" autofocus')}
  ${field('Title', 'title', values.title, 'placeholder="left empty, the address is used"')}
  ${folders.length ? `<div class="field_pair">
    <label class="field">
      <span class="field_label">Folder</span>
      <span class="field_select"><select class="field_input" name="folder">${folders.map(candidate => `<option${candidate.id === slugify(values.folder || folder?.title || '') ? ' selected' : ''}>${escape(candidate.title)}</option>`).join('')}</select></span>
    </label>
    ${field('Or start a new folder', 'new_folder', values.new_folder, 'placeholder="its name"')}
  </div>` : field('Folder', 'new_folder', values.new_folder, 'required placeholder="the name of your first folder"')}
  ${editor('Note', 'note', values.note, { rows: 3, compact: true })}

  <p class="form_actions">
    <button class="button button--primary" type="submit">${editing ? 'Save' : 'Add'}</button>
    ${editing ? `<a class="button" href="${escape(values.url)}">Open the link</a>` : ''}
  </p>
</form>
${editing ? deleteForm('/admin/bookmarks/delete', { from: folder.id, index, was: values.was }, 'bookmark') : ''}`,
  }))
}

function bookmarkForm(url) {
  const folders = parseBookmarks(bookmarksText())
  const folder  = folders.find(candidate => candidate.id === url.searchParams.get('folder'))

  // A new bookmark can arrive filled in, from a bookmark-bar button
  if (url.pathname.replace(/\/$/, '').endsWith('/new')) {
    return bookmarkPage({ folders, folder: folder || folders[0], values: { url: url.searchParams.get('url') || '', title: url.searchParams.get('title') || '', note: url.searchParams.get('note') || '' } })
  }

  const index = Number(url.searchParams.get('index'))
  const link  = folder?.links[index]

  if (!link) return page(404, layout({ title: 'Not found', section: 'bookmarks', list: bookmarksList(), crumbs: ['bookmarks'], main: notice('That bookmark does not exist (any more).', 'problem') }))

  return bookmarkPage({ folders, folder, index, values: { ...link, was: link.url } })
}

// Reads the form of a bookmark. A problem comes back as text.
function bookmarkFrom(form) {
  let url
  try { url = new URL(trimmed(form, 'url')).href } catch { return { problem: 'Not saved: that address is not a full address. It should start with https://' } }

  return { bookmark: { url, title: trimmed(form, 'title') || hostOf(url), note: trimmed(form, 'note') }, target: trimmed(form, 'new_folder') || trimmed(form, 'folder') || 'Unsorted' }
}

function bookmarkAdd(form) {
  const folders = parseBookmarks(bookmarksText())
  const { bookmark, target, problem } = bookmarkFrom(form)

  if (problem) return bookmarkPage({ folders, folder: folders.find(candidate => candidate.title === trimmed(form, 'folder')), values: Object.fromEntries(form), said: notice(problem, 'problem'), status: 400 })

  writeFileSync(bookmarksFile(), addBookmark(bookmarksText(), { folder: target, ...bookmark }))
  return redirect(`/admin/bookmarks/?folder=${slugify(target)}&added`)
}

// The bookmark is found by its folder and place, and checked against the
// address it had when the form was made, in case the file changed meanwhile
function bookmarkChange(form, drop) {
  const text    = bookmarksText()
  const folders = parseBookmarks(text)
  const folder  = folders.find(candidate => candidate.id === form.get('from'))
  const index   = Number(form.get('index'))
  const link    = folder?.links[index]
  const back    = problem => bookmarkPage({ folders, folder, index: link ? index : undefined, values: Object.fromEntries(form), said: notice(problem, 'problem'), status: 400 })

  if (!link || link.url !== form.get('was')) return back('Not saved: the bookmarks file changed since this form was opened. Open the bookmark again from its folder.')

  if (drop) {
    if (!form.has('sure')) return back('Nothing was deleted.')

    writeFileSync(bookmarksFile(), replaceBookmark(text, link))
    return redirect(`/admin/bookmarks/?folder=${folder.id}&deleted`)
  }

  const { bookmark, target, problem } = bookmarkFrom(form)
  if (problem) return back(problem)

  // Same folder: the lines are swapped in place. Another folder: taken out here, added there.
  writeFileSync(bookmarksFile(), slugify(target) === folder.id
    ? replaceBookmark(text, link, bookmark)
    : addBookmark(replaceBookmark(text, link), { folder: target, ...bookmark }))

  return redirect(`/admin/bookmarks/?folder=${slugify(target)}&saved`)
}

function bookmarksWhole(url) {
  return page(200, layout({
    title: 'The bookmarks file',
    section: 'bookmarks',
    list: bookmarksList(),
    crumbs: ['bookmarks', 'file'],
    main: `${url.searchParams.has('saved') ? notice('Saved. <a href="/bookmarks/">View the bookmarks in the preview</a>') : ''}
<form method="post" action="/admin/bookmarks/save">
  ${hidden({})}
  <p class="form_kind">The whole file</p>

  ${area('bookmarks.md', 'text', bookmarksText(), 'rows="24" autofocus', 'To put folders or bookmarks in another order, or rename a folder, move the lines here. A “## Name” line starts a folder.', 'field_input--code')}

  <p class="form_actions"><button class="button button--primary" type="submit">Save the file</button></p>
</form>`,
  }))
}

function bookmarksSave(form) {
  writeFileSync(bookmarksFile(), `${(form.get('text') || '').replace(/\r\n/g, '\n').trim()}\n`)
  return redirect('/admin/bookmarks/file?saved')
}

/*
** About
** ---------------------
*/
function aboutPage(url) {
  const { head, body } = read('about.md')

  return page(200, layout({
    title: 'About',
    section: 'about',
    crumbs: ['about'],
    main: `${url.searchParams.has('saved') ? saved(false, '/') : ''}
<form method="post" action="/admin/about/save">
  ${hidden({})}
  <p class="form_kind">The home page</p>

  ${field('Title', 'title', head.title, 'autofocus')}
  ${field('Lede', 'lede', head.lede, '', 'The line under the title. Links work here: [words](address)')}
  ${field('Description', 'description', head.description, '', 'Shown by search engines, not on the page')}
  ${field('Elsewhere', 'elsewhere', head.elsewhere, 'placeholder="GitHub https://github.com/you, Mastodon https://example.social/@you"', 'Your places on other sites, shown in the menu. A name and an address each, with commas between')}
  ${editor('Text', 'body', body, { folder: 'home', rows: 14 })}

  <p class="form_actions">
    <button class="button button--primary" type="submit">Save</button>
    <a class="button" href="/">View</a>
  </p>
</form>`,
  }))
}

function aboutSave(form) {
  const { head } = read('about.md')

  for (const name of ['title', 'description', 'lede', 'elsewhere']) {
    if (trimmed(form, name)) head[name] = trimmed(form, name)
    else delete head[name]
  }

  write(['about.md'], head, form.get('body') || '')
  return redirect('/admin/about/?saved')
}

/*
** Publish
** Description: Shows what would go up first. Publishing runs the same
**              command as ./s92 publish, which also saves the history
**              of content/.
** ---------------------
*/
function publishPage(sent) {
  const result   = sent || run('publish', '--dry-run')
  const lines    = `${result.stdout || ''}\n${result.stderr || ''}`.split('\n').map(line => line.trimEnd()).filter(line => line && !line.startsWith('sftp>') && !line.startsWith('*'))
  const changes  = lines.filter(line => /^\s+(upload|remove)\s/.test(line))
  const warnings = lines.filter(line => line.startsWith('Warning:'))
  const rest     = lines.filter(line => !changes.includes(line) && !warnings.includes(line) && !line.startsWith('Dry run'))
  const uploads  = changes.filter(line => line.includes('upload')).length
  const history  = existsSync(join(CONTENT, '.git')) ? spawnSync('git', ['-C', CONTENT, 'status', '--porcelain'], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean).length : 0

  const summary = sent
    ? notice(result.status === 0 ? 'Done.' : 'It did not finish. Nothing is marked as published, so the next publish tries again.', result.status === 0 ? 'done' : 'problem')
    : result.status !== 0 ? ''
    : changes.length ? notice(`${uploads} ${uploads === 1 ? 'file' : 'files'} to upload, ${changes.length - uploads} to remove.`)
    : notice('The site is up to date.')

  return page(200, layout({
    title: 'Publish',
    section: 'publish',
    crumbs: ['publish'],
    main: `<p class="form_kind">Publish</p>
${summary}
${!sent && history ? notice(`Your content history has ${history} unsaved ${history === 1 ? 'change' : 'changes'}. Publishing saves ${history === 1 ? 'it' : 'them'}.`) : ''}
${warnings.map(warning => notice(escape(warning), 'problem')).join('\n')}
${[...rest, ...changes].length ? `<pre class="output">${escape([...rest, ...changes.map(line => line.trim())].join('\n'))}</pre>` : ''}
${!sent && result.status === 0 && (changes.length || history) ? `<form method="post" action="/admin/publish/">
  ${hidden({})}
  <p class="form_actions"><button class="button button--primary" type="submit">${changes.length ? 'Publish' : 'Save the history'}</button></p>
</form>` : ''}`,
  }))
}

/*
** Pictures
** Description: A picture is saved next to the text it belongs to. The
**              photo field sends the file as it is; House sends a form
**              with the file in it. Both get the same answer.
** ---------------------
*/
const FOLDERS = { notebook: 'notebook', work: 'work', home: '' }
const TYPES   = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.svg': 'image/svg+xml' }

function upload(url, given, bytes) {
  const folder = join(CONTENT, FOLDERS[url.searchParams.get('folder')] ?? 'notebook')
  const type   = extname(basename(given || '')).toLowerCase()

  if (!TYPES[type]) return page(415, 'Only pictures can be added: jpg, png, webp, avif, gif or svg.', 'text/plain; charset=utf-8')

  // A second picture with the same name gets a number
  const stem = slugify(basename(given).slice(0, -type.length)) || 'picture'
  let name   = `${stem}${type}`
  for (let number = 2; existsSync(join(folder, name)); number++) name = `${stem}-${number}${type}`

  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, name), bytes)

  // name is for the photo field; the other three are what House asks for
  return page(200, JSON.stringify({ name, fileName: name, fileUrl: name, mimetype: TYPES[type] }), 'application/json')
}

// The parts of a form that carries a file: its text fields, and the file
function multipart(bytes, type) {
  const found = /boundary=(?:"([^"]+)"|([^;]+))/.exec(type || '')
  const parts = { fields: {}, file: null }
  if (!found) return parts

  const mark = Buffer.from(`--${found[1] || found[2]}`)

  for (let at = bytes.indexOf(mark), next; (next = bytes.indexOf(mark, at + mark.length)) !== -1; at = next) {
    const part  = bytes.subarray(at + mark.length + 2, next - 2)
    const split = part.indexOf('\r\n\r\n')
    const head  = part.subarray(0, split).toString('utf8')
    const file  = /filename="([^"]*)"/.exec(head)

    if (file) parts.file = { name: file[1], bytes: part.subarray(split + 4) }
    else parts.fields[/name="([^"]*)"/.exec(head)?.[1]] = part.subarray(split + 4).toString('utf8')
  }

  return parts
}

/*
** Requests
** ---------------------
*/
const page     = (status, body, type = 'text/html; charset=utf-8') => ({ status, body, headers: { 'Content-Type': type, 'Cache-Control': 'no-store' } })
const redirect = to => ({ status: 303, body: '', headers: { Location: to } })

const sectionPage = (section, title, list, url, what) => page(200, layout({
  title, section, list, crumbs: [section],
  main: `${url.searchParams.has('deleted') ? notice('Deleted.') : ''}<p class="form_kind">${title}</p>\n<p>Pick ${what} from the list, or start a new one with the ${section === 'work' ? 'button' : 'buttons'} above it.</p>`,
}))

// Which admin page edits what is shown at a path of the site
function editorFor(path) {
  const [section, slug] = path.split('/').filter(Boolean)

  if (section === 'notebook' && slug) {
    const entry = readNotebook({ drafts: true }).find(candidate => candidate.slug === slug)
    if (entry) return `/admin/notebook/edit?file=${encodeURIComponent(entry.file)}`
  }

  if (section === 'work' && slug) {
    const project = readWork({ drafts: true }).find(candidate => candidate.slug === slug)
    if (project) return `/admin/work/edit?file=${encodeURIComponent(project.file)}`
  }

  return section ? `/admin/${SECTIONS.some(([id]) => id === section) ? section : 'notebook'}/` : '/admin/about/'
}

function body(request, limit = 30 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0

    request.on('data', chunk => {
      size += chunk.length
      if (size > limit) reject(new Error('too large'))
      else chunks.push(chunk)
    })
    request.on('end', () => resolve(Buffer.concat(chunks)))
    request.on('error', reject)
  })
}

export async function admin(request, url, origins) {
  const path = url.pathname.replace(/\/$/, '') || '/admin'
  const file = { '/admin/admin.css': 'text/css; charset=utf-8', '/admin/admin.js': 'text/javascript; charset=utf-8', '/admin/house.min.js': 'text/javascript; charset=utf-8' }[path]

  if (file) return page(200, readFileSync(join(import.meta.dirname, 'admin', basename(path))), file)

  if (!existsSync(join(ROOT, 'content'))) {
    return page(200, layout({ title: 'No content yet', section: '', main: notice('There is no content/ folder yet. Start from the example: <code>cp -R example content</code>, then start <code>./s92 dev</code> again.', 'problem') }))
  }

  if (request.method === 'GET') {
    if (path === '/admin') return redirect('/admin/notebook/')
    if (path === '/admin/edit') return redirect(editorFor(url.searchParams.get('path') || '/'))

    if (path === '/admin/notebook') return sectionPage('notebook', 'Notebook', notebookList(), url, 'an entry')
    if (path === '/admin/notebook/new' || path === '/admin/notebook/edit') return notebookForm(url)

    if (path === '/admin/work') return sectionPage('work', 'Work', workList(), url, 'a project')
    if (path === '/admin/work/new' || path === '/admin/work/edit') return workForm(url)

    if (path === '/admin/bookmarks') return bookmarksPage(url)
    if (path === '/admin/bookmarks/new' || path === '/admin/bookmarks/edit') return bookmarkForm(url)
    if (path === '/admin/bookmarks/file') return bookmarksWhole(url)

    if (path === '/admin/about') return aboutPage(url)
    if (path === '/admin/publish') return publishPage()

    return page(404, layout({ title: 'Not found', section: '', main: notice('There is no admin page at this address.', 'problem') }))
  }

  // Anything that changes a file: only from the admin's own pages, and only with the token
  const bytes = await body(request)
  const sent  = path === '/admin/upload' && request.method === 'POST' ? multipart(bytes, request.headers['content-type']) : null
  const form  = new URLSearchParams(request.method === 'POST' && !sent ? bytes.toString('utf8') : '')
  const token = request.headers['x-token'] || form.get('token') || sent?.fields.token

  if (!origins.includes(request.headers.origin) || token !== TOKEN) return page(403, 'Refused: this did not come from the admin.', 'text/plain; charset=utf-8')

  if (path === '/admin/upload') {
    if (sent) return sent.file ? upload(url, sent.file.name, sent.file.bytes) : page(400, 'No file was sent.', 'text/plain; charset=utf-8')
    if (request.method === 'PUT') return upload(url, url.searchParams.get('name'), bytes)
  }

  if (request.method === 'POST') {
    if (path === '/admin/notebook/save') return notebookSave(form)
    if (path === '/admin/notebook/delete') return remove('notebook', form)
    if (path === '/admin/work/save') return workSave(form)
    if (path === '/admin/work/delete') return remove('work', form)
    if (path === '/admin/bookmarks/add') return bookmarkAdd(form)
    if (path === '/admin/bookmarks/update') return bookmarkChange(form, false)
    if (path === '/admin/bookmarks/delete') return bookmarkChange(form, true)
    if (path === '/admin/bookmarks/save') return bookmarksSave(form)
    if (path === '/admin/about/save') return aboutSave(form)
    if (path === '/admin/publish') return publishPage(run('publish'))
  }

  return page(404, 'Not found', 'text/plain; charset=utf-8')
}
