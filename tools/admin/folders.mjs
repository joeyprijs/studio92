/*
** ---------------------
** Title: folders.mjs
** Description: A folder in the admin: its name, the folder it is in, its
**              address, and what folder.md says about it. A folder is a
**              folder in content/: saving one under another name or in
**              another folder moves it, with everything in it. Its
**              entries' old addresses lead on to the new once it is
**              published (addresses.mjs). One is deleted only once it
**              holds nothing.
**              folder.md is only there when it says something the name on
**              disk does not: the name, when the-site would not read as
**              The site, a description, or a place in the order.
** ---------------------
*/
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { RESERVED, nameOf, read, readSite, write } from '../content.mjs'
import { CONTENT } from '../site.mjs'
import { count, escape, fullDay, slugify } from '../text.mjs'
import { folderList } from './entries.mjs'
import {
  FORM, addressProp, deleteDialog, docLede, docTitle, folderSelect, hidden, moreDelete, notice,
  oneLine, prop, props, savedAt, toast, tools, trimmed, undoToast,
} from './form.mjs'
import { adminHref, layout, page, redirect } from './layout.mjs'

// What the description is for, said while it is empty
const DESCRIBE = 'Add a description, shown beside its list and by search engines'

// What a folder holds, besides its folder.md: entries, folders, pictures
const held = path => readdirSync(join(CONTENT, path))
  .filter(name => name !== 'folder.md' && name !== '.DS_Store')

// folder.md says only what the name on disk does not. lines: the lines to
// set, and an empty one to take out. The others it has stay as they are.
function describe(path, lines) {
  const { head } = read(path, 'folder.md')

  for (const [line, value] of Object.entries(lines)) {
    if (value) head[line] = value
    else delete head[line]
  }

  if (Object.keys(head).length) write([path, 'folder.md'], head, '')
  else rmSync(join(CONTENT, path, 'folder.md'), { force: true })
}

// What is in a folder, under its form: the folders in it, each with how
// much it holds, and in a line its entries, drafts and the last one added
function overview(folder) {
  const drafts = folder.entries.filter(entry => entry.draft).length
  const newest = folder.entries.find(entry => !entry.draft)
  const said   = [
    count(folder.entries.length, 'entry', 'entries'),
    drafts && count(drafts, 'draft', 'drafts'),
    newest && `the last added on ${fullDay(newest.date)}`,
  ].filter(Boolean).join(', ')

  const rows = folder.folders.map(each => `<li><a href="${adminHref(each)}">${escape(each.title)}</a>`
    + `<span>${count(each.entries.length, 'entry', 'entries')}</span></li>`)

  return `<section class="doc_in" aria-labelledby="in-title">
  <h2 class="doc_group" id="in-title">In ${escape(folder.title)}</h2>
  <p class="field_hint">${said[0].toUpperCase()}${said.slice(1)}.</p>${rows.length ? `
  <ul class="changes" role="list">
    ${rows.join('\n    ')}
  </ul>` : ''}
  <a class="tab" href="/admin/folder/new?in=${encodeURIComponent(folder.path)}">+ Folder in it</a>
</section>`
}

// Where it stands among the folders beside it, and buttons that move it a
// place: the way to do it by the form, where dragging it in the menu (or
// Alt and an arrow) cannot be. A button sends the form to the move instead.
function place(folder, site) {
  const beside = folder.parent ? folder.parent.folders : site.folders
  const at     = beside.indexOf(folder)
  const button = (step, label, end) => '<button class="button button--small" type="submit" '
    + `formaction="/admin/folder/move" name="step" value="${step}"${end ? ' disabled' : ''}>`
    + `${label}</button>`

  return `<div class="prop">
  <span class="prop_name">Place</span>
  <span class="prop_moves">
    ${button('up', 'Up', at === 0)}
    ${button('down', 'Down', at === beside.length - 1)}
  </span>
  <span class="prop_hint">${at + 1} of ${beside.length} beside it. Or drag it in the menu.</span>
</div>`
}

// One page for a new folder (in: the folder it starts in) and one that exists,
// laid out as a folder's page on the site: its name, and the description
// beside its list. It is moved among the folders beside it by dragging its
// row in the menu. One is deleted only once it is empty.
function folderPage(site, { folder, values, said = '', status = 200 }) {
  const holds = folder && held(folder.path).length
  const where = folderSelect('in', site.folders, { chosen: values.in, top: 'The top', leave: folder?.path })
  const empty = holds ? `it holds ${count(holds, 'file or folder', 'files and folders')}` : ''

  return page(status, layout({
    title: folder ? folder.title : 'New folder',
    here: folder ? folder.path : 'folder/new',
    list: folder ? folderList(folder) : '',
    crumbs: [folder ? 'folder.md' : 'new'], // the file this form writes, read across after the list's title
    tools: tools({
      view: folder?.href,
      fresh: !folder,
      saved: folder && savedAt(`${folder.path}/folder.md`),
      more: folder && [moreDelete('folder', empty && `Not while ${empty}`)],
    }),
    main: `${said}
<form method="post" action="/admin/folder/save" id="${FORM}">
  ${hidden(folder ? { path: folder.path, back: adminHref(folder) } : {})}
  ${docTitle('name', values.name, 'Name', `required${folder ? '' : ' autofocus'}`)}
  ${docLede('description', values.description, DESCRIBE)}

  ${props([
    prop('In', 'in', where),
    addressProp(values, values.in, 'folder', 'the name'),
    folder && place(folder, site),
  ])}
</form>
${folder ? overview(folder) : ''}
${folder && !holds ? deleteDialog('/admin/folder/delete', { path: folder.path }, 'folder') : ''}`,
  }))
}

// The form of a new folder. One that exists has its form at its own address
// (folderAt): the form's old address leads there.
export function folderForm(url) {
  const site   = readSite({ drafts: true })
  const fresh  = url.pathname.replace(/\/$/, '').endsWith('/new')
  const folder = !fresh && site.each.find(candidate => candidate.path === url.searchParams.get('path'))

  if (fresh) return folderPage(site, { values: { in: url.searchParams.get('in') || '' } })

  return folder ? redirect(adminHref(folder)) : gone()
}

// A folder's own address in the admin: its form, beside its list, where
// nothing is picked yet, as a folder's page on the site is
export function folderAt(path, url) {
  const site   = readSite({ drafts: true })
  const folder = site.each.find(candidate => candidate.path === path)

  if (!folder) return gone()

  const said = url.searchParams.has('saved') ? toast('Saved.')
    : url.searchParams.get('deleted') ? undoToast('Deleted.', '/admin/entry/restore', {
      stamp: url.searchParams.get('deleted'),
    })
    : url.searchParams.has('deleted') ? toast('Deleted.') : ''

  return folderPage(site, { folder, values: valuesOf(folder), said })
}

const gone = () => page(404, layout({
  title: 'Not found', here: '', main: notice('That folder does not exist (any more).', 'problem'),
}))

// What the form of a folder is filled in with
const valuesOf = ({ title, description, slug, parent }) => (
  { name: title, description, slug, in: parent?.path ?? '' }
)

/*
** Saving
** ---------------------
*/
export function folderSave(form) {
  const site   = readSite({ drafts: true })
  const asked  = trimmed(form, 'path')
  const folder = site.each.find(candidate => candidate.path === asked)
  const name   = oneLine(form, 'name')
  const into   = trimmed(form, 'in')
  const parent = site.each.find(candidate => candidate.path === into)
  const slug   = slugify(trimmed(form, 'slug') || name)
  const path   = into ? `${into}/${slug}` : slug

  const back = (problem, field) => folderPage(site, {
    folder,
    values: Object.fromEntries(form),
    said: notice(problem, 'problem', field),
    status: 400,
  })

  if (asked && !folder) return back('That folder does not exist (any more).')
  if (!name) return back('A folder needs a name.', 'name')
  if (!slug) return back('That name makes no address. Use some letters or numbers.', 'slug')
  if (into && !parent) return back('The folder it should go in does not exist (any more).')
  if (asked && (into === asked || into.startsWith(`${asked}/`))) {
    return back('A folder cannot go into itself.')
  }

  // One address, one page: not that of another folder or entry, of the list of
  // every entry, or of a page the site or the admin has of its own
  const taken = (!into && RESERVED.includes(slug))
    || (path !== asked && existsSync(join(CONTENT, path)))
    || (parent?.own ?? []).some(entry => entry.slug === slug)
    || slug === 'all'

  if (taken) return back(`The address /${path}/ is taken. Try another name.`, 'slug')

  // A folder that moves takes everything in it along
  if (!folder) mkdirSync(join(CONTENT, path), { recursive: true })
  else if (path !== asked) renameSync(join(CONTENT, asked), join(CONTENT, path))

  describe(path, { title: name === nameOf(slug) ? '' : name, description: oneLine(form, 'description') })

  return redirect(`/admin/${path}/?saved`)
}

// Only an empty one goes, and only with the box ticked
export function folderDelete(form) {
  const path   = trimmed(form, 'path')
  const site   = readSite({ drafts: true })
  const folder = site.each.find(candidate => candidate.path === path)

  if (!folder) return redirect('/admin/')

  if (held(path).length || !form.has('sure')) {
    const said = notice('Nothing was deleted.', 'problem')
    return folderPage(site, { folder, values: valuesOf(folder), said, status: 400 })
  }

  rmSync(join(CONTENT, path), { recursive: true })
  return redirect(folder.parent ? adminHref(folder.parent) : '/admin/')
}

// To another place among the folders beside it: a step up or down (step),
// or a place counted from 0 (to), as a drag in the menu sends it. Each of
// them is given its place in its folder.md, so the order stays as it is shown.
export function folderMove(form) {
  const site   = readSite({ drafts: true })
  const folder = site.each.find(candidate => candidate.path === trimmed(form, 'path'))
  const back   = trimmed(form, 'back').startsWith('/admin/') ? trimmed(form, 'back') : '/admin/'

  if (!folder) return redirect(back)

  const beside = (folder.parent ? folder.parent.folders : site.folders).filter(each => each !== folder)
  const at     = (folder.parent ? folder.parent.folders : site.folders).indexOf(folder)
  const to     = form.has('to') ? Number(form.get('to')) : at + (form.get('step') === 'up' ? -1 : 1)

  if (!Number.isInteger(to) || to < 0 || to > beside.length) return redirect(back)

  beside.splice(to, 0, folder)
  beside.forEach((each, index) => describe(each.path, { order: String(index + 1) }))

  return redirect(back)
}
