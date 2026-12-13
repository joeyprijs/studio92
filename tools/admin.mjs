/*
** ---------------------
** Title: admin.mjs
** Description: The admin: pages with forms that write the files in content/.
**              It lives inside ./s92 dev, at /admin/, on this machine only.
**              Nothing here is ever built into the site.
**              This file reads a request and hands it to the page it is
**              for. The pages themselves are in admin/, one file a section.
** ---------------------
*/
import { existsSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { CATEGORIES, LINK_SECTIONS, files, readEntries, readWork, removeText } from './content.mjs'
import { ROOT } from './site.mjs'
import { GROUPS, groupDelete, groupPage, groupSave } from './admin/groups.mjs'
import { notice } from './admin/form.mjs'
import { PLAIN, SECTIONS, TOKEN, layout, page, redirect } from './admin/layout.mjs'
import { linkAdd, linkChange, linkEditor, linkForm, linksSave, linksWhole } from './admin/links.mjs'
import { multipart, upload } from './admin/pictures.mjs'
import { publishNow, publishPreview } from './admin/publish.mjs'
import { singlePage, singleSave } from './admin/single.mjs'
import { workForm, workSave } from './admin/work.mjs'
import { entryForm, entrySave } from './admin/writing.mjs'

const NO_CONTENT = 'There is no content/ folder yet. '
  + 'Start from the example: <code>cp -R example content</code>, then start <code>./s92 dev</code> again.'

// The admin's own stylesheet and scripts, in admin/
const FILES = {
  '/admin/admin.css':    'text/css; charset=utf-8',
  '/admin/admin.js':     'text/javascript; charset=utf-8',
  '/admin/house.min.js': 'text/javascript; charset=utf-8',
}

// Where the Edit button on a previewed page leads: the form of that page
function editorFor(path) {
  const parts = path.split('/').filter(Boolean)
  // A kind of favorites or a category of the writing, a step in under its section
  const under = { favorites: LINK_SECTIONS, ...CATEGORIES }[parts[0]]?.includes(parts[1])
  const [section, slug] = under ? parts.slice(1) : parts

  if ((section === 'writing' || CATEGORIES.writing.includes(section)) && slug) {
    const entry = readEntries({ drafts: true }).find(candidate => candidate.slug === slug)
    if (entry) return `/admin/writing/edit?file=${encodeURIComponent(entry.file)}`
  }

  if ((section === 'work' || CATEGORIES.work.includes(section)) && slug) {
    const project = readWork({ drafts: true }).find(candidate => candidate.slug === slug)
    if (project) return `/admin/work/edit?file=${encodeURIComponent(project.file)}`
  }

  if (LINK_SECTIONS.includes(section) && slug) {
    const form = linkEditor(section, slug)
    if (form) return form
  }

  // Any other page: its section, or the writing when the admin has no such section
  if (!section) return '/admin/about/'

  return `/admin/${SECTIONS.some(item => item.id === section) ? section : 'writing'}/`
}

// Deletes an entry or a project. The file has to be one of the listed ones.
function remove(section, form) {
  const file = form.get('file') || ''

  if (!form.has('sure') || !files(section).includes(`${file}.md`)) {
    return page(400, layout({
      title: 'Not deleted',
      section,
      crumbs: [section],
      main: notice('Nothing was deleted.', 'problem'),
    }))
  }

  removeText(section, file)
  return redirect(`/admin/${section}/?deleted`)
}

// Everything a request sends, up to a size no form of the admin comes near.
// More than that is not kept, and then there is nothing to give back.
const LIMIT = 30 * 1024 * 1024

function body(request) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0

    request.on('data', chunk => {
      size += chunk.length
      if (size <= LIMIT) chunks.push(chunk)
    })
    request.on('end', () => resolve(size > LIMIT ? null : Buffer.concat(chunks)))
    request.on('error', reject)
  })
}

export async function admin(request, url, origins) {
  const path = url.pathname.replace(/\/$/, '') || '/admin'

  if (FILES[path]) {
    return page(200, readFileSync(join(import.meta.dirname, 'admin', basename(path))), FILES[path])
  }

  if (!existsSync(join(ROOT, 'content'))) {
    return page(200, layout({ title: 'No content yet', section: '', main: notice(NO_CONTENT, 'problem') }))
  }

  if (request.method === 'GET') {
    if (path === '/admin') return redirect('/admin/about/')
    if (path === '/admin/edit') return redirect(editorFor(url.searchParams.get('path') || '/'))

    if (path === '/admin/writing') return entryForm(url, readEntries({ drafts: true })[0]?.file)
    if (path === '/admin/writing/new' || path === '/admin/writing/edit') return entryForm(url)

    if (path === '/admin/work') return workForm(url, readWork({ drafts: true })[0]?.file)
    if (path === '/admin/work/new' || path === '/admin/work/edit') return workForm(url)

    // The kinds of favorites and the categories of the writing: their names
    for (const [key, { base }] of Object.entries(GROUPS)) {
      if (path === base || path === `${base}/new` || path === `${base}/edit`) return groupPage(key, url)
    }

    // A category opens on its first entry or project, with its own in the list
    for (const category of CATEGORIES.writing) {
      if (path === `/admin/${category}`) return entryForm(url, '', category)
    }

    for (const category of CATEGORIES.work) {
      if (path === `/admin/${category}`) return workForm(url, '', category)
    }

    // Every kind of favorites is kept the same way, and has the same pages
    for (const section of LINK_SECTIONS) {
      const base = `/admin/${section}`

      if (path === base) return linkForm(section, url, true)
      if (path === `${base}/new` || path === `${base}/edit`) return linkForm(section, url)
      if (path === `${base}/file`) return linksWhole(section, url)
    }

    if (path === '/admin/about') return singlePage('about', url)
    if (path === '/admin/colophon') return singlePage('colophon', url)
    if (path === '/admin/publish') return publishPreview()

    return page(404, layout({
      title: 'Not found',
      section: '',
      main: notice('There is no admin page at this address.', 'problem'),
    }))
  }

  // Anything that changes a file: only from the admin's own pages, and only
  // with the token. A picture comes as a form with a file in it (sent), the
  // rest as a plain form.
  const bytes = await body(request)
  if (!bytes) return page(413, 'That is too large: the admin takes 30 MB at most.', PLAIN)

  const posted = request.method === 'POST'
  const sent   = posted && path === '/admin/upload' ? multipart(bytes, request.headers['content-type']) : null
  const form   = new URLSearchParams(posted && !sent ? bytes.toString('utf8') : '')
  const token  = form.get('token') || sent?.fields.token

  if (!origins.includes(request.headers.origin) || token !== TOKEN) {
    return page(403, 'Refused: this did not come from the admin.', PLAIN)
  }

  if (sent) {
    return sent.file ? upload(url, sent.file.name, sent.file.bytes) : page(400, 'No file was sent.', PLAIN)
  }

  if (posted) {
    if (path === '/admin/writing/save') return entrySave(form)
    if (path === '/admin/writing/delete') return remove('writing', form)
    if (path === '/admin/work/save') return workSave(form)
    if (path === '/admin/work/delete') return remove('work', form)

    for (const [key, { base }] of Object.entries(GROUPS)) {
      if (path === `${base}/save`) return groupSave(key, url, form)
      if (path === `${base}/delete`) return groupDelete(key, url, form)
    }

    for (const section of LINK_SECTIONS) {
      const base = `/admin/${section}`

      if (path === `${base}/add`) return linkAdd(section, form)
      if (path === `${base}/update`) return linkChange(section, form, false)
      if (path === `${base}/delete`) return linkChange(section, form, true)
      if (path === `${base}/save`) return linksSave(section, form)
    }

    if (path === '/admin/about/save') return singleSave('about', form)
    if (path === '/admin/colophon/save') return singleSave('colophon', form)
    if (path === '/admin/publish') return publishNow()
  }

  return page(404, 'Not found', PLAIN)
}
