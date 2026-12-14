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
import { count, escape, slugify } from '../text.mjs'
import { folderList } from './entries.mjs'
import { actions, deleteForm, details, field, folderField, hidden, notice, trimmed } from './form.mjs'
import { adminHref, layout, page, redirect } from './layout.mjs'

const SEARCH = 'Shown beside its list, over it on a small screen, and by search engines'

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

// The buttons that move a folder a place up or down among the folders beside
// it (beside, in their order). back: the admin page to come back to.
export function moveButtons(folder, beside, back) {
  const at     = beside.indexOf(folder)
  const button = (step, label, end) => {
    const named = `aria-label="Move ${escape(folder.title)} ${step}"${end ? ' disabled' : ''}`

    return `<form method="post" action="/admin/folder/move">
  ${hidden({ path: folder.path, step, back })}
  <button class="button" type="submit" ${named}>${label}</button>
</form>`
  }

  return `<span class="order_moves">
${button('up', 'Up', at === 0)}
${button('down', 'Down', at === beside.length - 1)}
</span>`
}

// Where a folder stands among the folders beside it, and the way to move it
function place(folder, site) {
  const beside = folder.parent ? folder.parent.folders : site.folders
  const back   = adminHref(folder)

  return `<div class="form_place">
  <p class="form_group">Place</p>
  ${moveButtons(folder, beside, back)}
  <p class="field_hint">Among the folders beside it, as the menu shows them.</p>
</div>`
}

// One page for a new folder (in: the folder it starts in) and one that exists
function folderPage(site, { folder, values, said = '', status = 200 }) {
  const holds = folder && held(folder.path).length
  const where = folderField('In', 'in', site.folders, {
    chosen: values.in, top: 'The top', leave: folder?.path,
  })

  const removal = holds
    ? `<p class="field_hint">It holds ${count(holds, 'file or folder', 'files and folders')}. `
      + 'A folder can be deleted once it is empty.</p>'
    : deleteForm('/admin/folder/delete', { path: folder?.path }, 'folder')

  return page(status, layout({
    title: folder ? folder.title : 'New folder',
    here: folder ? folder.path : 'folder/new',
    list: folder ? folderList(folder) : '',
    crumbs: [folder ? 'folder.md' : 'new'], // the file this form writes, read across after the list's title
    main: `${said}
<form method="post" action="/admin/folder/save">
  ${hidden(folder ? { path: folder.path } : {})}
  <p class="form_kind">Folder${folder ? '' : ' – new'}</p>

  ${field('Name', 'name', values.name, `required${folder ? '' : ' autofocus'} placeholder="Notes"`)}
  ${field('Description', 'description', values.description, '', SEARCH)}

  ${details(where, values, 'folder', 'the name')}

  ${actions(['<button class="button button--primary" type="submit">Save</button>'])}
</form>
${folder ? `${place(folder, site)}\n${removal}` : ''}`,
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

  const said = url.searchParams.has('saved') ? notice('Saved.')
    : url.searchParams.has('deleted') ? notice('Deleted.') : ''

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
  const name   = trimmed(form, 'name')
  const into   = trimmed(form, 'in')
  const parent = site.each.find(candidate => candidate.path === into)
  const slug   = slugify(trimmed(form, 'slug') || name)
  const path   = into ? `${into}/${slug}` : slug

  const back = problem => folderPage(site, {
    folder,
    values: Object.fromEntries(form),
    said: notice(problem, 'problem'),
    status: 400,
  })

  if (asked && !folder) return back('That folder does not exist (any more).')
  if (!name) return back('A folder needs a name.')
  if (!slug) return back('That name makes no address. Use some letters or numbers.')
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

  if (taken) return back(`The address /${path}/ is taken. Try another name.`)

  // A folder that moves takes everything in it along
  if (!folder) mkdirSync(join(CONTENT, path), { recursive: true })
  else if (path !== asked) renameSync(join(CONTENT, asked), join(CONTENT, path))

  describe(path, { title: name === nameOf(slug) ? '' : name, description: trimmed(form, 'description') })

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

// Up or down a place among the folders beside it (step). Each of them is
// given its place in its folder.md, so the order stays as it is shown.
export function folderMove(form) {
  const site   = readSite({ drafts: true })
  const folder = site.each.find(candidate => candidate.path === trimmed(form, 'path'))
  const back   = trimmed(form, 'back').startsWith('/admin/') ? trimmed(form, 'back') : '/admin/'

  if (!folder) return redirect(back)

  const beside = [...(folder.parent ? folder.parent.folders : site.folders)]
  const at     = beside.indexOf(folder)
  const to     = at + (form.get('step') === 'up' ? -1 : 1)

  if (to < 0 || to >= beside.length) return redirect(back)

  ;[beside[at], beside[to]] = [beside[to], beside[at]]
  beside.forEach((each, index) => describe(each.path, { order: String(index + 1) }))

  return redirect(back)
}
