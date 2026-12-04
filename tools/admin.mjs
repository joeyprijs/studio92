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
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { CONTENT, ROOT, escape, files, hostOf, read, readBookmarks, readNotebook, readWork, slugify, write } from './content.mjs'
import { SITE } from './templates.mjs'

// Every form carries this, and a save without it is refused. Another website
// open in your browser cannot read it, so it cannot write to your files.
const TOKEN = randomBytes(16).toString('hex')

const SECTIONS = [['notebook', 'Notebook'], ['work', 'Work'], ['bookmarks', 'Bookmarks'], ['about', 'About']]
const KINDS    = { text: 'Text', quote: 'Quote', link: 'Link', photo: 'Photo' }
const PICTURES = ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.svg']
const MONTHS   = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/*
** Helpers
** ---------------------
*/
const today = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const day = iso => `${Number(iso.slice(8))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`

const hidden = fields => Object.entries({ token: TOKEN, ...fields }).map(([name, value]) => `<input type="hidden" name="${name}" value="${escape(value)}">`).join('\n')

const field = (label, name, value = '', extra = '') => `<label class="field">
  <span class="field_label">${label}</span>
  <input class="field_input" name="${name}" value="${escape(value)}" ${extra}>
</label>`

// The line break after the opening tag keeps a first empty line of the text
const area = (label, name, value = '', extra = '', modifier = '') => `<label class="field">
  <span class="field_label">${label}</span>
  <textarea class="field_input field_input--text ${modifier}" name="${name}" ${extra}>
${escape(value)}</textarea>
</label>`

const check = (label, name, checked, extra = '') => `<label class="field field--check">
  <input type="checkbox" name="${name}"${checked ? ' checked' : ''} ${extra}>
  <span>${label}</span>
</label>`

const notice = (text, kind = 'done') => `<p class="notice notice--${kind}" role="status">${text}</p>`

const run = (...words) => spawnSync(process.execPath, [join(ROOT, 's92'), ...words], { encoding: 'utf8', timeout: 300000 })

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

    <title>${escape(title)} · ${SITE.name} admin</title>

    <script src="/assets/javascript/theme.js"></script>
    <link rel="stylesheet" href="/assets/stylesheets/application.css">
    <link rel="stylesheet" href="/admin/admin.css">
    <link rel="icon" href="/assets/images/favicon.svg" type="image/svg+xml">

    <script src="/admin/admin.js" type="module"></script>
  </head>

  <body>
    <div class="app app--entry">
      <nav class="pane pane--menu menu" aria-label="Admin">
        <a class="menu_brand" href="/admin/">${SITE.name}<span> admin</span></a>

        <ul class="menu_list" role="list">
          ${items}
        </ul>

        <a class="menu_item menu_feed" href="/">View the site</a>
        <a class="menu_item" href="/admin/publish/"${section === 'publish' ? ' aria-current="page"' : ''}>Publish</a>
      </nav>

      ${list}

      <main class="pane pane--content" id="content">
        <nav class="pane_bar" aria-label="Breadcrumb">
          <ol class="crumbs" role="list">${trail}</ol>
        </nav>

        <div class="form">
          ${main}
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

const deleteForm = (section, file, what) => `<form class="form_delete" method="post" action="/admin/${section}/delete">
  ${hidden({ file })}
  ${check(`Yes, delete this ${what}`, 'sure', false, 'required')}
  <button class="button" type="submit">Delete</button>
</form>`

const details = fields => `<fieldset class="form_details">
  <legend class="field_label">Details</legend>
  ${fields.join('\n  ')}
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
              <time class="list_meta" datetime="${entry.date}">${day(entry.date).slice(0, -5)}</time>
            </a>
          </li>`).join('\n          '),
  })
}

function notebookFields(kind, head, body) {
  if (kind === 'quote') {
    return [area('Quote, without quote marks', 'body', body, 'rows="6" required autofocus'), field('By', 'by', head.by), field('Source', 'source', head.source)]
  }

  if (kind === 'link') {
    return [field('Title', 'title', head.title, 'autofocus'), field('Address', 'url', head.url, 'type="url" required placeholder="https://"'), area('Your note', 'body', body, 'rows="6"')]
  }

  if (kind === 'photo') {
    return [
      field('Title', 'title', head.title, 'autofocus'),
      `<div class="field">
  <span class="field_label">Picture</span>
  <span class="field_row">
    <input class="field_input" name="image" value="${escape(head.image || '')}" placeholder="harbour.jpg" aria-label="Picture file name">
    <label class="button">Choose a file<input class="visibility--visually-hidden" type="file" accept="image/*" data-upload="notebook" data-fill="image"></label>
  </span>
</div>`,
      field('What the picture shows, for people who cannot see it', 'alt', head.alt),
      area('Caption', 'body', body, 'rows="4"'),
    ]
  }

  return [
    field('Title', 'title', head.title, 'required autofocus'),
    field('Lede: the line under the title', 'lede', head.lede),
    area('Text', 'body', body, 'rows="18"'),
    `<label class="button button--quiet">Add a picture to the text<input class="visibility--visually-hidden" type="file" accept="image/*" data-upload="notebook" data-insert="body"></label>`,
  ]
}

function notebookForm(url) {
  const file  = url.searchParams.get('file') || ''
  const entry = file && readNotebook({ drafts: true }).find(candidate => candidate.file === file)

  if (file && !entry) return page(404, layout({ title: 'Not found', section: 'notebook', list: notebookList(), main: notice('That entry does not exist (any more).', 'problem') }))

  const kind = entry ? entry.kind : (url.searchParams.get('kind') in KINDS ? url.searchParams.get('kind') : 'text')
  const { head, body } = entry ? read('notebook', `${file}.md`) : { head: {}, body: '' }

  // A new entry can arrive filled in, from a link or a bookmark-bar button
  if (!entry) for (const name of ['title', 'url', 'by', 'source']) if (url.searchParams.get(name)) head[name] = url.searchParams.get(name)
  const text = entry ? body : url.searchParams.get('body') || ''

  return page(200, layout({
    title: entry ? entry.title : `New ${KINDS[kind].toLowerCase()}`,
    section: 'notebook',
    list: notebookList(file),
    crumbs: ['notebook', entry ? file : 'new'],
    main: `${entry && url.searchParams.has('saved') ? notice(`Saved. <a href="/notebook/${entry.slug}/">View it in the preview</a>`) : ''}
<form method="post" action="/admin/notebook/save">
  ${hidden({ original: file, kind })}
  <p class="form_kind">${KINDS[kind]}${entry ? '' : ' · new'}</p>

  ${notebookFields(kind, head, text).join('\n  ')}

  ${details([
    field('Date', 'date', entry ? entry.date : today(), 'type="date" required'),
    field('Address', 'slug', entry ? entry.slug : '', 'placeholder="made from the title" pattern="[a-z0-9-]*" title="The last part of the link: /notebook/address/"'),
    check('Draft: keep it out of the published site', 'draft', entry ? entry.draft : false),
  ])}

  <p class="form_actions">
    <button class="button button--primary" type="submit">Save</button>
    ${entry ? `<a class="button" href="/notebook/${entry.slug}/">View</a>` : ''}
  </p>
</form>
${entry ? deleteForm('notebook', file, 'entry') : ''}`,
  }))
}

function notebookSave(form) {
  const entries  = readNotebook({ drafts: true })
  const original = form.get('original') || ''
  if (original && !entries.some(entry => entry.file === original)) return problem('notebook', 'That entry does not exist any more.')

  const kind = form.get('kind') in KINDS ? form.get('kind') : 'text'
  const body = form.get('body') || ''
  const date = /^\d{4}-\d{2}-\d{2}$/.test(form.get('date') || '') ? form.get('date') : today()
  const slug = slugify(form.get('slug') || form.get('title') || body.split(/\s+/).slice(0, 5).join(' ')) || kind
  const stem = `${form.has('draft') ? '_' : ''}${date}-${slug}`

  if (entries.some(entry => entry.slug === slug && entry.file !== original)) {
    return problem('notebook', `Another entry already has the address /notebook/${slug}/. Go back and change the address.`)
  }

  // Start from the lines the file already has, so ones the form does not know are kept
  const head = original ? read('notebook', `${original}.md`).head : {}
  const set  = (name, always = false) => {
    const value = (form.get(name) || '').trim()
    if (value || always) head[name] = value
    else delete head[name]
  }

  if (kind === 'text')  { set('title'); set('lede') }
  if (kind === 'quote') { set('by', true); set('source') }
  if (kind === 'link')  { set('title'); set('url', true) }
  if (kind === 'photo') { set('title'); set('image', true); set('alt') }

  write(['notebook', `${stem}.md`], head, body)
  if (original && original !== stem) rmSync(join(CONTENT, 'notebook', `${original}.md`))

  return redirect(`/admin/notebook/edit?file=${encodeURIComponent(stem)}&saved`)
}

/*
** Work
** ---------------------
*/
const workParts = file => file.match(/^(_?)(?:(\d+)-)?(.+)$/)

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

function workForm(url) {
  const projects = readWork({ drafts: true })
  const file     = url.searchParams.get('file') || ''
  const project  = file && projects.find(candidate => candidate.file === file)

  if (file && !project) return page(404, layout({ title: 'Not found', section: 'work', list: workList(), main: notice('That project does not exist (any more).', 'problem') }))

  const { head, body } = project ? read('work', `${file}.md`) : { head: {}, body: '' }
  const next = Math.max(0, ...projects.map(candidate => Number(workParts(candidate.file)[2] || 0))) + 1

  return page(200, layout({
    title: project ? project.title : 'New project',
    section: 'work',
    list: workList(file),
    crumbs: ['work', project ? file : 'new'],
    main: `${project && url.searchParams.has('saved') ? notice(`Saved. <a href="/work/${project.slug}/">View it in the preview</a>`) : ''}
<form method="post" action="/admin/work/save">
  ${hidden({ original: file })}
  <p class="form_kind">Project${project ? '' : ' · new'}</p>

  ${field('Title', 'title', head.title, 'required autofocus')}
  ${field('Lede: one line on what it is', 'lede', head.lede)}
  ${area('Text', 'body', body, 'rows="18"')}
  <label class="button button--quiet">Add a picture to the text<input class="visibility--visually-hidden" type="file" accept="image/*" data-upload="work" data-insert="body"></label>

  ${details([
    field('Place in the list', 'order', project ? Number(workParts(file)[2] || next) : next, 'type="number" min="1" required'),
    field('Address', 'slug', project ? project.slug : '', 'placeholder="made from the title" pattern="[a-z0-9-]*" title="The last part of the link: /work/address/"'),
    check('Draft: keep it out of the published site', 'draft', project ? project.draft : false),
  ])}

  <p class="form_actions">
    <button class="button button--primary" type="submit">Save</button>
    ${project ? `<a class="button" href="/work/${project.slug}/">View</a>` : ''}
  </p>
</form>
${project ? deleteForm('work', file, 'project') : ''}`,
  }))
}

function workSave(form) {
  const projects = readWork({ drafts: true })
  const original = form.get('original') || ''
  if (original && !projects.some(project => project.file === original)) return problem('work', 'That project does not exist any more.')

  const slug  = slugify(form.get('slug') || form.get('title') || '') || 'project'
  const order = String(Math.max(1, parseInt(form.get('order'), 10) || 1)).padStart(2, '0')
  const stem  = `${form.has('draft') ? '_' : ''}${order}-${slug}`

  if (projects.some(project => project.slug === slug && project.file !== original)) {
    return problem('work', `Another project already has the address /work/${slug}/. Go back and change the address.`)
  }

  const head = original ? read('work', `${original}.md`).head : {}
  for (const name of ['title', 'lede']) {
    const value = (form.get(name) || '').trim()
    if (value) head[name] = value
    else delete head[name]
  }

  write(['work', `${stem}.md`], head, form.get('body') || '')
  if (original && original !== stem) rmSync(join(CONTENT, 'work', `${original}.md`))

  return redirect(`/admin/work/edit?file=${encodeURIComponent(stem)}&saved`)
}

// Shared by the notebook and work: the file has to be one of the listed ones
function remove(section, form) {
  const file = form.get('file') || ''

  if (!form.has('sure') || !files(section).includes(`${file}.md`)) return problem(section, 'Nothing was deleted.')

  rmSync(join(CONTENT, section, `${file}.md`))
  return redirect(`/admin/${section}/?deleted`)
}

/*
** Bookmarks
** Description: One file. A form adds a bookmark to a folder; everything
**              else (changing, moving, removing) is done in the file itself.
** ---------------------
*/
export function addBookmark(text, { folder, title, url, note }) {
  const item  = `- [${title.replace(/[[\]]/g, '')}](${url.replace(/\(/g, '%28').replace(/\)/g, '%29')})${note ? `\n  ${note.replace(/\s*\n\s*/g, ' ')}` : ''}`
  const lines = text.replace(/\r\n/g, '\n').trimEnd().split('\n')
  const start = lines.findIndex(line => /^##\s+/.test(line) && slugify(line.replace(/^##\s+/, '')) === slugify(folder))

  // A folder that is not there yet is started at the end
  if (start === -1) return `${[...lines, '', `## ${folder}`, '', item].join('\n').trim()}\n`

  let end = lines.findIndex((line, index) => index > start && /^##\s+/.test(line))
  if (end === -1) end = lines.length
  while (end > start + 1 && !lines[end - 1].trim()) end--

  lines.splice(end, 0, ...(end === start + 1 ? ['', item] : [item]))
  return `${lines.join('\n')}\n`
}

function bookmarksPage(url) {
  const folders = readBookmarks()
  const total   = folders.reduce((sum, folder) => sum + folder.links.length, 0)
  const file    = join(CONTENT, 'bookmarks.md')
  const said    = url.searchParams.has('added') ? notice('Added. <a href="/bookmarks/">View the bookmarks in the preview</a>') : url.searchParams.has('saved') ? notice('Saved. <a href="/bookmarks/">View the bookmarks in the preview</a>') : ''

  return page(200, layout({
    title: 'Bookmarks',
    section: 'bookmarks',
    crumbs: ['bookmarks'],
    list: `<section class="pane pane--list" aria-labelledby="list-title">
        <header class="pane_header">
          <h2 class="pane_title" id="list-title">Bookmarks</h2>
          <span class="pane_count">${total} ${total === 1 ? 'link' : 'links'}</span>
        </header>

        <ol class="list" role="list">
          ${folders.map(folder => `<li><span class="list_row"><span class="list_title">${escape(folder.title)}</span><span class="list_meta">${folder.links.length}</span></span></li>`).join('\n          ')}
        </ol>
      </section>`,
    main: `${said}
<form method="post" action="/admin/bookmarks/add">
  ${hidden({})}
  <p class="form_kind">Add a bookmark</p>

  ${field('Address', 'url', url.searchParams.get('url') || '', 'type="url" required placeholder="https://" autofocus')}
  ${field('Title', 'title', url.searchParams.get('title') || '', 'placeholder="left empty, the address is used"')}
  ${folders.length ? `<div class="field_pair">
    <label class="field">
      <span class="field_label">Folder</span>
      <span class="field_select"><select class="field_input" name="folder">${folders.map(folder => `<option>${escape(folder.title)}</option>`).join('')}</select></span>
    </label>
    ${field('Or start a new folder', 'new_folder', '', 'placeholder="its name"')}
  </div>` : field('Folder', 'new_folder', '', 'required placeholder="the name of your first folder"')}
  ${area('Note', 'note', url.searchParams.get('note') || '', 'rows="3"')}

  <p class="form_actions"><button class="button button--primary" type="submit">Add</button></p>
</form>

<form method="post" action="/admin/bookmarks/save">
  ${hidden({})}
  <p class="form_kind">The whole file</p>

  ${area('To change, move or remove a bookmark, edit it here', 'text', existsSync(file) ? readFileSync(file, 'utf8') : '', 'rows="24"', 'field_input--code')}

  <p class="form_actions"><button class="button" type="submit">Save the file</button></p>
</form>`,
  }))
}

function bookmarksAdd(form) {
  const file = join(CONTENT, 'bookmarks.md')
  let url

  try { url = new URL(form.get('url')).href } catch { return problem('bookmarks', 'That address is not a full address. It should start with https://') }

  writeFileSync(file, addBookmark(existsSync(file) ? readFileSync(file, 'utf8') : '', {
    url,
    title:  (form.get('title') || '').trim() || hostOf(url),
    folder: (form.get('new_folder') || '').trim() || (form.get('folder') || '').trim() || 'Unsorted',
    note:   (form.get('note') || '').trim(),
  }))

  return redirect('/admin/bookmarks/?added')
}

function bookmarksSave(form) {
  writeFileSync(join(CONTENT, 'bookmarks.md'), `${(form.get('text') || '').replace(/\r\n/g, '\n').trim()}\n`)
  return redirect('/admin/bookmarks/?saved')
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
    main: `${url.searchParams.has('saved') ? notice('Saved. <a href="/">View it in the preview</a>') : ''}
<form method="post" action="/admin/about/save">
  ${hidden({})}
  <p class="form_kind">The home page</p>

  ${field('Title', 'title', head.title, 'autofocus')}
  ${field('Lede: the line under the title', 'lede', head.lede)}
  ${field('Description, for search engines', 'description', head.description)}
  ${area('Text', 'body', body, 'rows="14"')}

  <p class="form_actions">
    <button class="button button--primary" type="submit">Save</button>
    <a class="button" href="/">View</a>
  </p>
</form>`,
  }))
}

function aboutSave(form) {
  const { head } = read('about.md')

  for (const name of ['title', 'description', 'lede']) {
    const value = (form.get(name) || '').trim()
    if (value) head[name] = value
    else delete head[name]
  }

  write(['about.md'], head, form.get('body') || '')
  return redirect('/admin/about/?saved')
}

/*
** Publish
** Description: Shows what would go up first. Publishing runs the same
**              command as ./s92 publish.
** ---------------------
*/
function publishPage(sent) {
  const result = sent || run('publish', '--dry-run')
  const lines  = `${result.stdout || ''}${result.stderr || ''}`.trim().split('\n').filter(line => !line.startsWith('sftp>') && !line.startsWith('*'))
  const ready  = !sent && result.status === 0 && lines.some(line => line.startsWith('Dry run'))

  return page(200, layout({
    title: 'Publish',
    section: 'publish',
    crumbs: ['publish'],
    main: `<p class="form_kind">${sent ? 'Publish' : 'Ready to publish'}</p>
${sent ? notice(result.status === 0 ? 'Done.' : 'It did not finish. Nothing is marked as published.', result.status === 0 ? 'done' : 'problem') : ''}
<pre class="output">${escape(lines.join('\n'))}</pre>
${ready ? `<form method="post" action="/admin/publish/">
  ${hidden({})}
  <p class="form_actions"><button class="button button--primary" type="submit">Publish</button></p>
</form>` : ''}`,
  }))
}

/*
** Pictures
** Description: A picture is saved next to the text it belongs to
** ---------------------
*/
function upload(url, bytes) {
  const folder = ['notebook', 'work'].includes(url.searchParams.get('folder')) ? url.searchParams.get('folder') : 'notebook'
  const given  = basename(url.searchParams.get('name') || 'picture').toLowerCase()
  const type   = extname(given)

  if (!PICTURES.includes(type)) return page(415, 'Only pictures can be added: jpg, png, webp, avif, gif or svg.', 'text/plain')

  // A second picture with the same name gets a number
  const stem = slugify(given.slice(0, -type.length)) || 'picture'
  let name   = `${stem}${type}`
  for (let number = 2; existsSync(join(CONTENT, folder, name)); number++) name = `${stem}-${number}${type}`

  writeFileSync(join(CONTENT, folder, name), bytes)
  return page(200, JSON.stringify({ name }), 'application/json')
}

/*
** Requests
** ---------------------
*/
const page     = (status, body, type = 'text/html; charset=utf-8') => ({ status, body, headers: { 'Content-Type': type, 'Cache-Control': 'no-store' } })
const redirect = to => ({ status: 303, body: '', headers: { Location: to } })
const problem  = (section, text) => page(400, layout({ title: 'Not saved', section, crumbs: [section], main: notice(escape(text), 'problem') }))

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
  const file = { '/admin/admin.css': 'text/css; charset=utf-8', '/admin/admin.js': 'text/javascript; charset=utf-8' }[path]

  if (file) return page(200, readFileSync(join(import.meta.dirname, 'admin', basename(path))), file)

  if (!existsSync(join(ROOT, 'content'))) {
    return page(200, layout({ title: 'No content yet', section: '', main: notice('There is no content/ folder yet. Start from the example: <code>cp -R example content</code>, then start <code>./s92 dev</code> again.', 'problem') }))
  }

  if (request.method === 'GET') {
    if (path === '/admin') return redirect('/admin/notebook/')
    if (path === '/admin/edit') return redirect(editorFor(url.searchParams.get('path') || '/'))

    if (path === '/admin/notebook') {
      return page(200, layout({
        title: 'Notebook', section: 'notebook', list: notebookList(), crumbs: ['notebook'],
        main: `${url.searchParams.has('deleted') ? notice('Deleted.') : ''}<p class="form_kind">Notebook</p>\n<p>Pick an entry from the list, or start a new one with the buttons above it.</p>`,
      }))
    }
    if (path === '/admin/notebook/new' || path === '/admin/notebook/edit') return notebookForm(url)

    if (path === '/admin/work') {
      return page(200, layout({
        title: 'Work', section: 'work', list: workList(), crumbs: ['work'],
        main: `${url.searchParams.has('deleted') ? notice('Deleted.') : ''}<p class="form_kind">Work</p>\n<p>Pick a project from the list, or start a new one with the button above it.</p>`,
      }))
    }
    if (path === '/admin/work/new' || path === '/admin/work/edit') return workForm(url)

    if (path === '/admin/bookmarks') return bookmarksPage(url)
    if (path === '/admin/about') return aboutPage(url)
    if (path === '/admin/publish') return publishPage()

    return page(404, layout({ title: 'Not found', section: '', main: notice('There is no admin page at this address.', 'problem') }))
  }

  // Anything that changes a file: only from the admin's own pages, and only with the token
  const bytes = await body(request)
  const form  = new URLSearchParams(request.method === 'POST' ? bytes.toString('utf8') : '')
  const token = request.headers['x-token'] || form.get('token')

  if (!origins.includes(request.headers.origin) || token !== TOKEN) return page(403, 'Refused: this did not come from the admin.', 'text/plain')

  if (request.method === 'PUT' && path === '/admin/upload') return upload(url, bytes)

  if (request.method === 'POST') {
    if (path === '/admin/notebook/save') return notebookSave(form)
    if (path === '/admin/notebook/delete') return remove('notebook', form)
    if (path === '/admin/work/save') return workSave(form)
    if (path === '/admin/work/delete') return remove('work', form)
    if (path === '/admin/bookmarks/add') return bookmarksAdd(form)
    if (path === '/admin/bookmarks/save') return bookmarksSave(form)
    if (path === '/admin/about/save') return aboutSave(form)
    if (path === '/admin/publish') return publishPage(run('publish'))
  }

  return page(404, 'Not found', 'text/plain')
}
