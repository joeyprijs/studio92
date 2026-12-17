/*
** ---------------------
** Title: entries.mjs
** Description: The entries in the admin: the list of a folder, the form of
**              one entry, and what a save does to its file. Every entry is
**              kept the same way, wherever it is: a text, a link that is
**              kept, a thing that was made.
** ---------------------
*/
import { copyFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { COVER_KINDS, ENTRY_FILES, read, readSite, saveText } from '../content.mjs'
import { CONTENT } from '../site.mjs'
import { entryRow, icon, listPath, newestOf } from '../templates.mjs'
import { count, escape, isDay, slugify, today } from '../text.mjs'
import { fetchCover, hasCover, keepCover, removeCover } from './covers.mjs'
import { trash, untrash } from './trash.mjs'
import {
  FORM, addressProp, deleteDialog, docLede, docTitle, editor, folderSelect, hidden, moreDelete,
  moreFile, moreForm, notice, oneLine, prop, propDate, propInput, props, propSwitch, saved,
  savedAt, stylesheet, toast, tools, trimmed,
} from './form.mjs'
import { adminHref, layout, listPane, page, redirect } from './layout.mjs'

const LINK = 'Where it can be had. The page ends with a button to it, with its picture.'

// What is said after a change from the menu: to the picture of a link (entryCover), or a copy
const SAID = {
  fetched: 'The picture is fetched again.',
  missing: 'No picture could be fetched for its link.',
  removed: 'The picture is taken away.',
  chosen:  'The picture you chose is kept.',
  copied:  'This is a copy, kept as a draft.',
  restored: 'It is back.',
}

// The kinds of picture a link's picture can be: as a file picker asks for them, and by name
const KINDS = 'image/jpeg,image/png,image/webp'
const KIND  = { '.jpg': 'jpg', '.jpeg': 'jpg', '.png': 'png', '.webp': 'webp' }

// Where the form of an entry is
export const formOf = entry => `/admin/entry?file=${encodeURIComponent(entry.file)}`

// The site's own rows, of a folder and the folders in it. Here a row leads
// to the entry's form. Over them is the way to start one: a link, and the
// key N. current: the file of the entry whose form is open.
export function folderList(folder, current = '') {
  const { entries } = folder
  const newestYear  = newestOf(entries)

  const row = entry => entryRow(entry, {
    newestYear,
    mark: entry.file === current ? ' aria-current="page"' : '',
    href: formOf(entry),
  })

  return listPane({
    title: listPath(folder, adminHref),
    total: count(entries.length, 'entry', 'entries'),
    actions: [
      `<a class="tab" href="/admin/entry/new?folder=${encodeURIComponent(folder.path)}" `
        + 'data-hotkey="n" aria-keyshortcuts="n">+ Entry <kbd>N</kbd></a>',
    ],
    rows: entries.map(row),
  })
}

// The link, and beside it the way to open it, once it is saved
const linkField = (value, saved) => `<span class="prop_link">
    ${propInput('url', value, 'type="url" placeholder="Empty"')}${saved ? `
    <a class="prop_open" href="${escape(saved)}" target="_blank" rel="noreferrer" title="Open the link" `
      + `aria-label="Open the link">${icon('out')}</a>` : ''}
  </span>`

// One page for a new entry, an existing one, and one that could not be saved.
// It is laid out as the entry's page: its picture, title and lede, what is
// set about it, and its text. folder: the folder whose list stands beside it.
function entryPage(site, { entry, folder, values, said = '', status = 200 }) {
  const file  = entry ? entry.file : ''
  // The picture as it is in content/, so one just chosen shows before the site is built again
  const kind  = entry?.cover?.src.match(/\.\w+$/)?.[0]
  const cover = entry?.cover ? `<img class="doc_cover" src="/admin/content/${entry.file}${kind}" alt="">` : ''

  return page(status, layout({
    title: entry ? entry.title : 'New entry',
    here: folder.path,
    list: folderList(folder, file),
    crumbs: [entry ? entry.slug : 'new'],
    tools: tools({
      view: entry?.href,
      fresh: !entry,
      saved: entry && savedAt(`${entry.file}.md`),
      more: entry && [
        entry.url && moreForm('Fetch the picture again', '/admin/entry/cover', { file, act: 'fetch' }),
        entry.url && moreFile('Choose a picture…', `/admin/cover?file=${encodeURIComponent(file)}`, KINDS),
        entry.cover && moreForm('Take the picture away', '/admin/entry/cover', { file, act: 'remove' }),
        moreForm('Duplicate as a draft', '/admin/entry/duplicate', { file }),
        moreDelete('entry'),
      ],
    }),
    main: `${said}
<form method="post" action="/admin/entry/save" id="${FORM}">
  ${hidden({ original: file })}
  ${cover}
  ${docTitle('title', values.title, 'Title', entry ? 'required' : 'required autofocus')}
  ${docLede('lede', values.lede, 'Add a lede')}

  ${props([
    prop('Date', 'date', propDate('date', values.date)),
    prop('Folder', 'folder', folderSelect('folder', site.folders, { chosen: values.folder })),
    prop('Link', 'url', linkField(values.url, entry?.url), entry ? '' : LINK),
    addressProp(values, values.folder, 'entry'),
    prop('Draft', 'draft', propSwitch('draft', values.draft)),
  ])}

  ${editor('Text', 'body', values.body, { folder: values.folder })}
  ${stylesheet(values.style)}
</form>
${entry ? deleteDialog('/admin/entry/delete', { file }, 'entry') : ''}`,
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

// The form of an entry, with the list of its folder beside it
export function entryForm(url) {
  const site   = readSite({ drafts: true })
  const asked  = url.searchParams.get('file')
  const opened = site.entries.find(candidate => candidate.file === asked)

  if (!opened) return missing('entry')

  const cover   = url.searchParams.has('nocover') ? notice('No picture could be fetched for its link.') : ''
  const covered = SAID[url.searchParams.get('said')]

  return entryPage(site, {
    entry: opened,
    folder: opened.folder,
    values: valuesOf(opened),
    said: url.searchParams.has('saved') ? saved(opened.draft) + cover : covered ? toast(covered) : '',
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
// A link as a browser writes it out: with its slash, its host in small letters
function wholeLink(link = '') {
  try { return new URL(link).href } catch { return link }
}

// The pictures a text shows from beside it go along to its new folder.
// They are copied, as another text in the old folder may show them too.
function bringPictures(body, from, to) {
  if (from === to) return

  for (const [, name] of body.matchAll(/!\[[^\]]*\]\(([^)\s/:]+)\)/g)) {
    const was = join(CONTENT, from, name)
    const now = join(CONTENT, to, name)

    if (existsSync(was) && !existsSync(now)) copyFileSync(was, now)
  }
}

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
  const words = given || oneLine(form, 'title') || body.split(/\s+/).slice(0, 5).join(' ')
  const slug  = entry && given === entry.slug ? given : slugify(words) || 'entry'
  const file  = folder && `${folder.path}/${form.has('draft') ? '_' : ''}${date}-${slug}`

  // Whatever goes wrong, the form comes back with what was typed
  const back = (text, field) => entryPage(site, {
    entry,
    folder: folder ?? entry?.folder ?? site.each[0],
    values: { ...Object.fromEntries(form), draft: form.has('draft') },
    said: notice(text, 'problem', field),
    status: 400,
  })

  if (original && !entry) {
    return back('The entry you were editing is gone, so this was not saved. '
      + 'Save it again to keep it as a new entry.')
  }

  if (!folder) return back('Not saved: pick the folder it goes in.', 'folder')

  // One address, one page: not that of another entry, of a folder, or of the list of every entry
  const taken = slug === 'all'
    || folder.folders.some(each => each.slug === slug)
    || folder.own.some(each => each.slug === slug && each.file !== original)

  if (taken) {
    return back(`Not saved: ${folder.href}${escape(slug)}/ is taken. Give it another address.`, 'slug')
  }

  let address = ''
  try { address = trimmed(form, 'url') && new URL(trimmed(form, 'url')).href } catch {}

  if (trimmed(form, 'url') && !/^https?:/.test(address)) {
    return back('Not saved: the link is not a full address. It should start with https://', 'url')
  }

  // Start from the lines the file already has, so ones the form does not know are kept
  const head  = entry ? read(`${original}.md`).head : {}
  const lines = { title: oneLine(form, 'title'), lede: oneLine(form, 'lede'), url: address }

  for (const [name, value] of Object.entries(lines)) {
    if (value) head[name] = value
    else delete head[name]
  }

  saveText(file, { head, body, style: form.get('style') || '' }, original || file)
  if (entry) bringPictures(body, dirname(original), folder.path)

  // The picture of where it led before is not the picture of where it leads
  // now. One is fetched when it has a link and no picture yet. The link as
  // the file has it is read as the form sends it, so a slash is no change.
  if (wholeLink(entry?.url) !== address) removeCover(file)
  const fetched = address && !hasCover(file) ? await fetchCover(file, address) : {}

  return redirect(`/admin/entry?file=${encodeURIComponent(file)}&saved${fetched.problem ? '&nocover' : ''}`)
}

// Moves an entry into another folder, as a drag onto the folder in the menu
// sends it: a save of the entry as it is, with only its folder changed, so
// what lies beside it moves along and its address is checked as in any save
export function entryMove(form) {
  const site  = readSite({ drafts: true })
  const entry = site.entries.find(candidate => candidate.file === form.get('file'))

  if (!entry) return missing('entry')

  const { title = '', lede = '', url = '', body, style, date, slug, draft } = valuesOf(entry)
  const sent = new URLSearchParams({ original: entry.file, title, lede, url, body, style, date, slug })

  sent.set('folder', form.get('folder') || '')
  if (draft) sent.set('draft', 'on')

  return entrySave(sent)
}

// A copy of an entry as a draft of today, in the same folder, with "copy" in
// its title and its address, and its picture and stylesheet along with it
export function entryDuplicate(form) {
  const entry = readSite({ drafts: true }).entries.find(candidate => candidate.file === form.get('file'))
  if (!entry) return missing('entry')

  const folder = entry.folder.path
  const taken  = slug => slug === 'all'
    || [...entry.folder.own, ...entry.folder.folders].some(each => each.slug === slug)

  let slug = `${entry.slug}-copy`
  for (let number = 2; taken(slug); number++) slug = `${entry.slug}-copy-${number}`

  const file = `${folder}/_${today()}-${slug}`
  const { head, body } = read(`${entry.file}.md`)

  const title = `${head.title || entry.title} (copy)`

  saveText(file, { head: { ...head, title }, body, style: entry.style })
  for (const kind of COVER_KINDS) {
    const was = join(CONTENT, `${entry.file}.${kind}`)
    if (existsSync(was)) copyFileSync(was, join(CONTENT, `${file}.${kind}`))
  }

  return redirect(`/admin/entry?file=${encodeURIComponent(file)}&said=copied`)
}

// The picture of an entry's link: fetched again, or taken away (act)
export async function entryCover(form) {
  const entry = readSite({ drafts: true }).entries.find(candidate => candidate.file === form.get('file'))
  if (!entry) return missing('entry')

  let said = 'removed'
  if (form.get('act') === 'fetch' && entry.url) {
    said = (await fetchCover(entry.file, entry.url)).problem ? 'missing' : 'fetched'
  } else {
    removeCover(entry.file)
  }

  return redirect(`${formOf(entry)}&said=${said}`)
}

// A picture chosen by hand for an entry's link, sent as a file from its menu
export function coverUpload(url, given, bytes) {
  const asked = url.searchParams.get('file')
  const entry = readSite({ drafts: true }).entries.find(candidate => candidate.file === asked)
  const kind  = KIND[(given.match(/\.\w+$/)?.[0] || '').toLowerCase()]

  if (!entry) return page(404, 'That entry does not exist (any more).', 'text/plain; charset=utf-8')
  if (!kind) return page(415, 'A link\'s picture is a jpg, png or webp.', 'text/plain; charset=utf-8')

  keepCover(entry.file, kind, bytes)
  return page(200, JSON.stringify({ next: `${formOf(entry)}&said=chosen` }), 'application/json')
}

// Deletes an entry, with what lies beside it, when it is asked to be sure.
// It is kept aside for a week, to be put back (trash.mjs).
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

  const stamp = trash(entry.file, ENTRY_FILES)
  return redirect(`${adminHref(entry.folder)}?deleted=${stamp}`)
}

// Puts a deleted entry back, from the toast that said it was deleted
export function entryRestore(form) {
  const site = readSite({ drafts: true })

  // Back into the folder it was in, if that is still there, at an address no other entry has now
  const fits = file => {
    const path   = file.split('/').slice(0, -1).join('/')
    const slug   = file.split('/').at(-1).replace(/^_?\d{4}-\d\d-\d\d-/, '')
    const folder = site.each.find(each => each.path === path)

    return folder && ![...folder.own, ...folder.folders].some(each => each.slug === slug)
  }

  const file = untrash(form.get('stamp') || '', fits)

  if (!file) {
    return page(409, layout({
      title: 'Not put back',
      here: '',
      main: notice('It could not be put back: it is gone, or something else has its place now.', 'problem'),
    }))
  }

  return redirect(`/admin/entry?file=${encodeURIComponent(file)}&said=restored`)
}
