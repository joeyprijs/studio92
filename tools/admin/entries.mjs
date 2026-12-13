/*
** ---------------------
** Title: entries.mjs
** Description: The entries in the admin: the list of a folder, the form of
**              one entry, and what a save does to its file. Every entry is
**              kept the same way, wherever it is: a text, a link that is
**              kept, a thing that was made.
** ---------------------
*/
import { read, readSite, removeText, saveText } from '../content.mjs'
import { entryRow, listTitle, newestOf } from '../templates.mjs'
import { count, escape, fullDay, isDay, slugify, today } from '../text.mjs'
import { fetchCover, hasCover, removeCover } from './covers.mjs'
import {
  actions, deleteForm, details, editor, field, folderField, hidden, notice, saved, stylesheet, trimmed,
} from './form.mjs'
import { adminHref, layout, listPane, page, redirect } from './layout.mjs'

const LINK = 'What it is about, or where it can be had. The page ends with a button to it, '
  + 'and its picture is fetched from there.'

// Where the form of an entry is
export const formOf = entry => `/admin/entry?file=${encodeURIComponent(entry.file)}`

// The site's own rows, of a folder and the folders in it. Here a row leads
// to the entry's form. current: the file of the entry whose form is open.
export function folderList(folder, current = '') {
  const { entries } = folder
  const newestYear  = newestOf(entries)

  const row = entry => entryRow(entry, {
    newestYear,
    mark: entry.file === current ? ' aria-current="page"' : '',
    href: formOf(entry),
  })

  return listPane({
    title: listTitle(folder, adminHref),
    total: count(entries.length, 'entry', 'entries'),
    actions: [
      `<a class="tab" href="/admin/entry/new?folder=${encodeURIComponent(folder.path)}">+ Entry</a>`,
      `<a class="tab" href="/admin/folder?path=${encodeURIComponent(folder.path)}">Folder</a>`,
    ],
    rows: entries.map(row),
  })
}

// One page for a new entry, an existing one, and one that could not be saved.
// folder: the folder whose list stands beside it.
function entryPage(site, { entry, folder, values, said = '', status = 200 }) {
  const file = entry ? entry.file : ''
  const kind = entry
    ? `${escape(entry.folder.title)} · ${fullDay(entry.date)}${entry.draft ? ' · Draft' : ''}`
    : 'New entry'

  const first = field('Date', 'date', values.date, 'type="date" required')
    + folderField('Folder', 'folder', site.folders, { chosen: values.folder })

  return page(status, layout({
    title: entry ? entry.title : 'New entry',
    here: folder.path,
    list: folderList(folder, file),
    crumbs: [entry ? entry.slug : 'new'],
    main: `${said}
<form method="post" action="/admin/entry/save">
  ${hidden({ original: file })}
  <p class="form_kind">${kind}</p>

  ${field('Title', 'title', values.title, entry ? 'required' : 'required autofocus')}
  ${field('Lede', 'lede', values.lede, '', 'The line under the title')}
  ${field('Link', 'url', values.url, 'type="url" placeholder="https://"', LINK)}
  ${editor('Text', 'body', values.body, { folder: values.folder })}
  ${stylesheet(values.style)}

  ${details(first, values, 'entry')}

  ${actions(['<button class="button button--primary" type="submit">Save</button>',
    entry && `<a class="button" href="${entry.href}">View</a>`,
    entry?.url && `<a class="button" href="${escape(entry.url)}">Open the link</a>`], values.draft)}
</form>
${entry ? deleteForm('/admin/entry/delete', { file }, 'entry') : ''}`,
  }))
}

// What stands in the third pane when a folder holds nothing yet
function emptyPage(folder, said = '') {
  return page(200, layout({
    title: folder.title,
    here: folder.path,
    list: folderList(folder),
    crumbs: [folder.slug],
    main: `${said}
<p class="form_kind">${escape(folder.title)}</p>
<p>Nothing in this folder yet. Start with the buttons above the list.</p>`,
  }))
}

function missing(what) {
  return page(404, layout({
    title: 'Not found',
    here: '',
    crumbs: [],
    main: notice(`That ${what} does not exist (any more).`, 'problem'),
  }))
}

// A folder opens on its newest entry, as it does on the site
export function folderPage(path, url) {
  const site   = readSite({ drafts: true })
  const folder = site.each.find(candidate => candidate.path === path)
  const gone   = url.searchParams.has('deleted') ? notice('Deleted.') : ''

  if (!folder) return missing('folder')
  if (!folder.entries.length) return emptyPage(folder, gone)

  return entryForm(url, folder.entries[0], folder, gone)
}

// The form of an entry, with the list of its folder beside it (or of the
// folder it was opened from: in)
export function entryForm(url, entry, from, said = '') {
  const site   = readSite({ drafts: true })
  const asked  = url.searchParams.get('file')
  const opened = entry ?? site.entries.find(candidate => candidate.file === asked)

  if (!opened) return missing('entry')

  const cover = url.searchParams.has('nocover') ? notice('No picture could be fetched for its link.') : ''

  return entryPage(site, {
    entry: opened,
    folder: from ?? opened.folder,
    values: valuesOf(opened),
    said: url.searchParams.has('saved') ? saved(opened.draft, opened.href) + cover : said,
  })
}

// What the form of an entry is filled in with: its file as it is
function valuesOf(entry) {
  const { head, body } = read(`${entry.file}.md`)
  const { date, slug, draft, style, folder } = entry

  return { ...head, body, date, slug, draft, style, folder: folder.path }
}

// A new entry, in the folder it was started from. It can arrive filled in,
// from a link or a bookmark-bar button.
export function newEntry(url) {
  const site   = readSite({ drafts: true })
  const asked  = url.searchParams.get('folder')
  const folder = site.each.find(candidate => candidate.path === asked) ?? site.each[0]

  if (!folder) return redirect('/admin/folder/new')

  const values = { date: today(), folder: folder.path }
  for (const name of ['title', 'lede', 'url', 'body']) values[name] = url.searchParams.get(name) || ''

  return entryPage(site, { folder, values })
}

/*
** Saving
** ---------------------
*/
export async function entrySave(form) {
  const site     = readSite({ drafts: true })
  const original = form.get('original') || ''
  const entry    = site.entries.find(candidate => candidate.file === original)
  const folder   = site.each.find(candidate => candidate.path === form.get('folder'))
  const body     = form.get('body') || ''
  const date     = isDay(form.get('date') || '') ? form.get('date') : today()

  // An address you did not touch stays as it is. A new one is made from what
  // was typed for it, or else from the title, or else from the first words.
  const given = form.get('slug') || ''
  const words = given || form.get('title') || body.split(/\s+/).slice(0, 5).join(' ')
  const slug  = entry && given === entry.slug ? given : slugify(words) || 'entry'
  const file  = folder && `${folder.path}/${form.has('draft') ? '_' : ''}${date}-${slug}`

  // Whatever goes wrong, the form comes back with what was typed
  const back = text => entryPage(site, {
    entry,
    folder: folder ?? entry?.folder ?? site.each[0],
    values: { ...Object.fromEntries(form), draft: form.has('draft') },
    said: notice(text, 'problem'),
    status: 400,
  })

  if (original && !entry) {
    return back('The entry you were editing is gone, so this was not saved. '
      + 'Save it again to keep it as a new entry.')
  }

  if (!folder) return back('Not saved: pick the folder it goes in.')

  // One address, one page: not that of another entry, of a folder, or of the list of every entry
  const taken = slug === 'all'
    || folder.folders.some(each => each.slug === slug)
    || folder.own.some(each => each.slug === slug && each.file !== original)

  if (taken) {
    return back(`Not saved: ${folder.href}${escape(slug)}/ is taken. Change the address under Details.`)
  }

  let address = ''
  try { address = trimmed(form, 'url') && new URL(trimmed(form, 'url')).href } catch {}

  if (trimmed(form, 'url') && !/^https?:/.test(address)) {
    return back('Not saved: the link is not a full address. It should start with https://')
  }

  // Start from the lines the file already has, so ones the form does not know are kept
  const head  = entry ? read(`${original}.md`).head : {}
  const lines = { title: trimmed(form, 'title'), lede: trimmed(form, 'lede'), url: address }

  for (const [name, value] of Object.entries(lines)) {
    if (value) head[name] = value
    else delete head[name]
  }

  saveText(file, { head, body, style: form.get('style') || '' }, original || file)

  // The picture of where it led before is not the picture of where it leads
  // now. One is fetched when it has a link and no picture yet.
  if (entry?.url !== address) removeCover(file)
  const fetched = address && !hasCover(file) ? await fetchCover(file, address) : {}

  return redirect(`/admin/entry?file=${encodeURIComponent(file)}&saved${fetched.problem ? '&nocover' : ''}`)
}

// Deletes an entry, with what lies beside it, when the box is ticked
export function entryDelete(form) {
  const site  = readSite({ drafts: true })
  const entry = site.entries.find(candidate => candidate.file === form.get('file'))

  if (!entry) return missing('entry')

  if (!form.has('sure')) {
    return entryPage(site, {
      entry,
      folder: entry.folder,
      values: valuesOf(entry),
      said: notice('Nothing was deleted.', 'problem'),
      status: 400,
    })
  }

  removeText(entry.file)
  return redirect(`${adminHref(entry.folder)}?deleted`)
}
