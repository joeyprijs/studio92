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
**              The site, a description, a place in the order, or a verb.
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

const SEARCH = 'Shown by search engines, not on the page'
const VERB   = 'How the home page tells what was added here, as “wrote” or “listened to”. '
  + 'Without one, the nearest folder above it that has one tells it, or else it says “added”.'

const ORDER  = 'Where it stands among the folders beside it, in the menu: 1 first. '
  + 'Without one, it comes after those that have one, by its name.'

// What a folder holds, besides its folder.md: entries, folders, pictures
const held = path => readdirSync(join(CONTENT, path))
  .filter(name => name !== 'folder.md' && name !== '.DS_Store')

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
    crumbs: [folder ? folder.slug : 'new'],
    main: `${said}
<form method="post" action="/admin/folder/save">
  ${hidden(folder ? { path: folder.path } : {})}
  <p class="form_kind">Folder${folder ? '' : ' · new'}</p>

  ${field('Name', 'name', values.name, `required${folder ? '' : ' autofocus'} placeholder="Notes"`)}
  ${field('Description', 'description', values.description, '', SEARCH)}
  ${field('Verb', 'verb', values.verb, 'placeholder="wrote"', VERB)}
  ${field('Order', 'order', values.order, 'type="number" min="1" step="1"', ORDER)}

  ${details(where, values, 'folder', 'the name')}

  ${actions(['<button class="button button--primary" type="submit">Save</button>',
    folder && `<a class="button" href="${adminHref(folder)}">Its entries</a>`])}
</form>
${folder ? removal : ''}`,
  }))
}

export function folderForm(url) {
  const site   = readSite({ drafts: true })
  const fresh  = url.pathname.replace(/\/$/, '').endsWith('/new')
  const folder = !fresh && site.each.find(candidate => candidate.path === url.searchParams.get('path'))

  if (fresh) return folderPage(site, { values: { in: url.searchParams.get('in') || '' } })

  if (!folder) {
    const main = notice('That folder does not exist (any more).', 'problem')
    return page(404, layout({ title: 'Not found', here: '', main }))
  }

  const said = url.searchParams.has('saved') ? notice('Saved.') : ''
  return folderPage(site, { folder, values: valuesOf(folder), said })
}

// What the form of a folder is filled in with
const valuesOf = ({ title, description, verb, order, slug, parent }) => (
  { name: title, description, verb, order: order ?? '', slug, in: parent?.path ?? '' }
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

  // folder.md says only what the name on disk does not
  const { head } = read(path, 'folder.md')
  const lines    = {
    title:       name === nameOf(slug) ? '' : name,
    description: trimmed(form, 'description'),
    verb:        trimmed(form, 'verb'),
    order:       /^\d+$/.test(trimmed(form, 'order')) ? String(Number(trimmed(form, 'order'))) : '',
  }

  for (const [line, value] of Object.entries(lines)) {
    if (value) head[line] = value
    else delete head[line]
  }

  if (Object.keys(head).length) write([path, 'folder.md'], head, '')
  else rmSync(join(CONTENT, path, 'folder.md'), { force: true })

  return redirect(`/admin/folder?path=${encodeURIComponent(path)}&saved`)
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
