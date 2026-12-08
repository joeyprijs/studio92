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
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { basename, join } from 'node:path'
import { files, readNotebook, readWork } from './content.mjs'
import { CONTENT, ROOT } from './site.mjs'
import {
  bookmarkAdd, bookmarkChange, bookmarkForm, bookmarksPage, bookmarksSave, bookmarksWhole,
} from './admin/bookmarks.mjs'
import { notice } from './admin/form.mjs'
import { PLAIN, SECTIONS, TOKEN, layout, page, redirect } from './admin/layout.mjs'
import { notebookForm, notebookSave } from './admin/notebook.mjs'
import { multipart, upload } from './admin/pictures.mjs'
import { publishNow, publishPreview } from './admin/publish.mjs'
import { singlePage, singleSave } from './admin/single.mjs'
import { workForm, workSave } from './admin/work.mjs'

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
  const [section, slug] = path.split('/').filter(Boolean)

  if (section === 'notebook' && slug) {
    const entry = readNotebook({ drafts: true }).find(candidate => candidate.slug === slug)
    if (entry) return `/admin/notebook/edit?file=${encodeURIComponent(entry.file)}`
  }

  if (section === 'work' && slug) {
    const project = readWork({ drafts: true }).find(candidate => candidate.slug === slug)
    if (project) return `/admin/work/edit?file=${encodeURIComponent(project.file)}`
  }

  // Any other page: its section, or the notebook when the admin has no such section
  if (!section) return '/admin/about/'

  return `/admin/${SECTIONS.some(([id]) => id === section) ? section : 'notebook'}/`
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

  rmSync(join(CONTENT, section, `${file}.md`))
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

    if (path === '/admin/notebook') return notebookForm(url, readNotebook({ drafts: true })[0]?.file)
    if (path === '/admin/notebook/new' || path === '/admin/notebook/edit') return notebookForm(url)

    if (path === '/admin/work') return workForm(url, readWork({ drafts: true })[0]?.file)
    if (path === '/admin/work/new' || path === '/admin/work/edit') return workForm(url)

    if (path === '/admin/bookmarks') return bookmarksPage(url)
    if (path === '/admin/bookmarks/new' || path === '/admin/bookmarks/edit') return bookmarkForm(url)
    if (path === '/admin/bookmarks/file') return bookmarksWhole(url)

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
    if (path === '/admin/notebook/save') return notebookSave(form)
    if (path === '/admin/notebook/delete') return remove('notebook', form)
    if (path === '/admin/work/save') return workSave(form)
    if (path === '/admin/work/delete') return remove('work', form)
    if (path === '/admin/bookmarks/add') return bookmarkAdd(form)
    if (path === '/admin/bookmarks/update') return bookmarkChange(form, false)
    if (path === '/admin/bookmarks/delete') return bookmarkChange(form, true)
    if (path === '/admin/bookmarks/save') return bookmarksSave(form)
    if (path === '/admin/about/save') return singleSave('about', form)
    if (path === '/admin/colophon/save') return singleSave('colophon', form)
    if (path === '/admin/publish') return publishNow()
  }

  return page(404, 'Not found', PLAIN)
}
