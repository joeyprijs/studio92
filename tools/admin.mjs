/*
** ---------------------
** Title: admin.mjs
** Description: The admin: pages with forms that write the files in content/.
**              It lives inside ./s92 dev, at /admin/, on this machine only.
**              Nothing here is ever built into the site.
**              This file reads a request and hands it to the page it is
**              for. The pages themselves are in admin/, one file a part.
** ---------------------
*/
import { existsSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { readColophon, readSite } from './content.mjs'
import { searchIndex } from './feeds.mjs'
import { ROOT } from './site.mjs'
import {
  coverUpload, entryCover, entryDelete, entryDuplicate, entryForm, entryMove, entryRestore, entrySave, formOf,
  newEntry,
} from './admin/entries.mjs'
import { folderAt, folderDelete, folderForm, folderMove, folderSave } from './admin/folders.mjs'
import { notice } from './admin/form.mjs'
import { PLAIN, TOKEN, adminHref, layout, page, redirect } from './admin/layout.mjs'
import { peek } from './admin/peek.mjs'
import { multipart, shown, upload } from './admin/pictures.mjs'
import { publishNow, publishPreview } from './admin/publish.mjs'
import { settingsPage, settingsSave } from './admin/settings.mjs'
import { singlePage, singleSave } from './admin/single.mjs'

const NO_CONTENT = 'There is no content/ folder yet. '
  + 'Start from the example: <code>cp -R example content</code>, then start <code>./s92 dev</code> again.'

// The admin's own stylesheet and scripts, in admin/
const FILES = {
  '/admin/admin.css':    'text/css; charset=utf-8',
  '/admin/admin.js':     'text/javascript; charset=utf-8',
  '/admin/editor.js':    'text/javascript; charset=utf-8',
  '/admin/order.js':     'text/javascript; charset=utf-8',
  '/admin/house.min.js': 'text/javascript; charset=utf-8',
}

// Where the Edit button on a previewed page leads: the form of that page.
// A folder's own page, or its page with every entry, leads to its list.
function editorFor(path) {
  const site   = readSite({ drafts: true })
  const entry  = site.entries.find(candidate => candidate.href === path)
  const folder = site.each.find(candidate => [candidate.href, `${candidate.href}all/`].includes(path))

  if (entry) return formOf(entry)
  if (folder) return adminHref(folder)
  if (path === '/colophon/') return '/admin/colophon/'

  return '/admin/about/'
}

// The admin's own pages, which its search box finds too, by these words
const PAGES = [
  ['About', 'The home page', '/admin/about/', 'home start'],
  ['Settings', 'The site’s name, its address, your places elsewhere', '/admin/settings/', 'name address'],
  ['Publish', 'Send what changed to the site', '/admin/publish/', 'upload send live'],
  ['New folder', 'Start a folder at the top', '/admin/folder/new', 'add create'],
].map(([title, sub, url, text]) => ({ title, sub, url, kind: 'Admin', text }))

// What the admin's search box finds: what the site's finds, and drafts, each
// leading to its form through the same way as the Edit button, and the
// admin's own pages
function adminSearch() {
  const finds = JSON.parse(searchIndex({ colophon: readColophon(), site: readSite({ drafts: true }) }))
  const forms = finds.map(find => ({ ...find, url: `/admin/edit?path=${encodeURIComponent(find.url)}` }))

  return page(200, JSON.stringify([...forms, ...PAGES]), 'application/json; charset=utf-8')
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
    return page(200, layout({ title: 'No content yet', here: '', main: notice(NO_CONTENT, 'problem') }))
  }

  if (request.method === 'GET') {
    if (path === '/admin') return redirect('/admin/about/')
    if (path === '/admin/search.json') return adminSearch()
    if (path.startsWith('/admin/content/')) return shown(path.slice('/admin/content/'.length))
    if (path === '/admin/edit') return redirect(editorFor(url.searchParams.get('path') || '/'))

    if (path === '/admin/about') return singlePage('about', url)
    if (path === '/admin/colophon') return singlePage('colophon', url)
    if (path === '/admin/publish') return publishPreview()
    if (path === '/admin/settings') return settingsPage(url)

    if (path === '/admin/entry') return entryForm(url)
    if (path === '/admin/entry/new') return newEntry(url)
    if (path === '/admin/folder' || path === '/admin/folder/new') return folderForm(url)

    // Any other address is a folder's: its list, beside the folder's own form
    return folderAt(path.slice('/admin/'.length), url)
  }

  // Anything that changes a file: only from the admin's own pages, and only
  // with the token. A picture comes as a form with a file in it (sent), the
  // rest as a plain form.
  const bytes = await body(request)
  if (!bytes) return page(413, 'That is too large: the admin takes 30 MB at most.', PLAIN)

  const posted = request.method === 'POST'
  const files  = ['/admin/upload', '/admin/cover'].includes(path)
  const sent   = posted && files ? multipart(bytes, request.headers['content-type']) : null
  const form   = new URLSearchParams(posted && !sent ? bytes.toString('utf8') : '')
  const token  = form.get('token') || sent?.fields.token

  if (!origins.includes(request.headers.origin) || token !== TOKEN) {
    return page(403, 'Refused: this did not come from the admin.', PLAIN)
  }

  if (sent) {
    if (!sent.file) return page(400, 'No file was sent.', PLAIN)
    return path === '/admin/cover' ? coverUpload(url, sent.file.name, sent.file.bytes)
      : upload(url, sent.file.name, sent.file.bytes)
  }

  if (posted) {
    if (path === '/admin/entry/save') return entrySave(form)
    if (path === '/admin/entry/delete') return entryDelete(form)
    if (path === '/admin/entry/move') return entryMove(form)
    if (path === '/admin/entry/cover') return entryCover(form)
    if (path === '/admin/entry/duplicate') return entryDuplicate(form)
    if (path === '/admin/entry/restore') return entryRestore(form)
    if (path === '/admin/folder/save') return folderSave(form)
    if (path === '/admin/folder/delete') return folderDelete(form)
    if (path === '/admin/folder/move') return folderMove(form)
    if (path === '/admin/settings/save') return settingsSave(url, form)
    if (path === '/admin/about/save') return singleSave('about', form)
    if (path === '/admin/colophon/save') return singleSave('colophon', form)
    if (path === '/admin/publish') return publishNow()
    if (path === '/admin/peek') return peek(form)
  }

  return page(404, 'Not found', PLAIN)
}
