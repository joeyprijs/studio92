/*
** ---------------------
** Title: bookmarks.mjs
** Description: The bookmarks in the admin: the page of the site with a
**              form behind every bookmark, the form itself, and the whole
**              file as one text. What a change does to the file's lines
**              is in bookmarks-file.mjs.
** ---------------------
*/
import { writeFileSync } from 'node:fs'
import { escape, hostOf, parseBookmarks, slugify } from '../content.mjs'
import { bookmarksArticle } from '../templates.mjs'
import { addBookmark, bookmarksFile, bookmarksText, replaceBookmark } from './bookmarks-file.mjs'
import { area, deleteForm, editor, field, hidden, notice, trimmed } from './form.mjs'
import { layout, listPane, page, redirect } from './layout.mjs'

const VIEW  = '<a href="/bookmarks/">View the bookmarks in the preview</a>'
const WHOLE = 'To put folders or bookmarks in another order, or rename a folder, move the lines here. '
  + 'A “## Name” line starts a folder.'

/*
** Pages
** ---------------------
*/
// On the bookmarks page a row shows its folder in place, as on the site
// (here). From a form it leads back to that page, with its folder marked.
function bookmarksList({ current = '', here = false } = {}) {
  const folders = parseBookmarks(bookmarksText())
  const total   = folders.reduce((sum, folder) => sum + folder.links.length, 0)
  const base    = here ? '' : '/admin/bookmarks/'

  const mark = id => {
    if (here) return ' data-anchor'
    return id === current ? ' aria-current="true"' : ''
  }

  const row = (id, title, amount) => `<li>
            <a class="list_row" href="${base}#${id}"${mark(id)}>
              <span class="list_title">${escape(title)}</span>
              <span class="list_meta">${amount}</span>
            </a>
          </li>`

  const rows = [
    row('all', 'All', total),
    ...folders.map(folder => row(folder.id, folder.title, folder.links.length)),
  ]

  const actions = [
    `<a class="tab" href="/admin/bookmarks/new${current ? `?folder=${current}` : ''}">+ Bookmark</a>`,
    '<a class="tab" href="/admin/bookmarks/file">The whole file</a>',
  ]

  return listPane({
    title: 'Bookmarks',
    total: `${total} ${total === 1 ? 'link' : 'links'}`,
    actions: actions.join('\n          '),
    rows: rows.join('\n          '),
  })
}

// The bookmarks page of the site, laid out by the site's own template. Here
// a bookmark leads to its form, and every folder has a "new" beside it.
export function bookmarksPage(url) {
  const folders = parseBookmarks(bookmarksText())

  // "Added.", "Saved." or "Deleted.", after the change that led here
  const said = ['added', 'saved', 'deleted']
    .filter(word => url.searchParams.has(word))
    .map(word => notice(`${word[0].toUpperCase()}${word.slice(1)}. ${VIEW}`))
    .join('')

  const article = folders.length
    ? bookmarksArticle(folders, {
      href: (link, folder, index) => `/admin/bookmarks/edit?folder=${folder.id}&index=${index}`,
      add:  folder => `<a class="tab" href="/admin/bookmarks/new?folder=${folder.id}">+ Bookmark</a>`,
    })
    : '<h1>Bookmarks</h1>\n\n<p>No bookmarks yet. Start with the button above the list.</p>'

  return page(200, layout({
    title: 'Bookmarks',
    section: 'bookmarks',
    list: bookmarksList({ here: true }),
    crumbs: ['bookmarks'],
    article: `<article class="prose bookmarks" id="all">\n${said}\n${article}\n</article>`,
  }))
}

// One page for a new bookmark, an existing one, and one that could not be saved
function bookmarkPage({ folders, folder, index, values, said = '', status = 200 }) {
  const editing = index !== undefined

  // Which bookmark the form is about: its folder, its place there, and the
  // address it had when the form was made
  const which = editing ? { from: folder.id, index, was: values.was } : {}

  // The folder it goes in: one there is, or a new one. With no folder yet,
  // the first one is named here.
  const chosen  = slugify(values.folder || folder?.title || '')
  const option  = ({ id, title }) => `<option${id === chosen ? ' selected' : ''}>${escape(title)}</option>`
  const options = folders.map(option).join('')

  const where = folders.length
    ? `<div class="field_pair">
    <label class="field">
      <span class="field_label">Folder</span>
      <span class="field_select"><select class="field_input" name="folder">${options}</select></span>
    </label>
    ${field('Or start a new folder', 'new_folder', values.new_folder, 'placeholder="its name"')}
  </div>`
    : field('Folder', 'new_folder', values.new_folder, 'required placeholder="the name of your first folder"')

  return page(status, layout({
    title: editing ? values.title || 'Bookmark' : 'New bookmark',
    section: 'bookmarks',
    list: bookmarksList({ current: folder?.id }),
    crumbs: ['bookmarks', ...(folder ? [folder.id] : []), editing ? 'edit' : 'new'],
    main: `${said}
<form method="post" action="/admin/bookmarks/${editing ? 'update' : 'add'}">
  ${hidden(which)}
  <p class="form_kind">Bookmark${editing ? '' : ' · new'}</p>

  ${field('Address', 'url', values.url, 'type="url" required placeholder="https://" autofocus')}
  ${field('Title', 'title', values.title, 'placeholder="left empty, the address is used"')}
  ${where}
  ${editor('Note', 'note', values.note, { rows: 3, compact: true })}

  <p class="form_actions">
    <button class="button button--primary" type="submit">${editing ? 'Save' : 'Add'}</button>
    ${editing ? `<a class="button" href="${escape(values.url)}">Open the link</a>` : ''}
  </p>
</form>
${editing ? deleteForm('/admin/bookmarks/delete', which, 'bookmark') : ''}`,
  }))
}

export function bookmarkForm(url) {
  const folders = parseBookmarks(bookmarksText())
  const folder  = folders.find(candidate => candidate.id === url.searchParams.get('folder'))

  // A new bookmark can arrive filled in, from a bookmark-bar button
  if (url.pathname.replace(/\/$/, '').endsWith('/new')) {
    const given  = name => url.searchParams.get(name) || ''
    const values = { url: given('url'), title: given('title'), note: given('note') }

    return bookmarkPage({ folders, folder: folder || folders[0], values })
  }

  const index = Number(url.searchParams.get('index'))
  const link  = folder?.links[index]

  if (!link) {
    return page(404, layout({
      title: 'Not found',
      section: 'bookmarks',
      list: bookmarksList(),
      crumbs: ['bookmarks'],
      main: notice('That bookmark does not exist (any more).', 'problem'),
    }))
  }

  return bookmarkPage({ folders, folder, index, values: { ...link, was: link.url } })
}

// The whole file as one text, to move its lines about
export function bookmarksWhole(url) {
  const file = area(
    'bookmarks.md', 'text', bookmarksText(), 'rows="24" autofocus', WHOLE, 'field_input--code',
  )

  return page(200, layout({
    title: 'The bookmarks file',
    section: 'bookmarks',
    list: bookmarksList(),
    crumbs: ['bookmarks', 'file'],
    main: `${url.searchParams.has('saved') ? notice(`Saved. ${VIEW}`) : ''}
<form method="post" action="/admin/bookmarks/save">
  ${hidden({})}
  <p class="form_kind">The whole file</p>

  ${file}

  <p class="form_actions"><button class="button button--primary" type="submit">Save the file</button></p>
</form>`,
  }))
}

/*
** Saves
** ---------------------
*/
// Reads the form of a bookmark. A problem comes back as text.
function bookmarkFrom(form) {
  let address
  try { address = new URL(trimmed(form, 'url')) } catch {}

  if (!address || !/^https?:$/.test(address.protocol)) {
    return { problem: 'Not saved: that address is not a full address. It should start with https://' }
  }

  const url = address.href

  return {
    bookmark: { url, title: trimmed(form, 'title') || hostOf(url), note: trimmed(form, 'note') },
    target: trimmed(form, 'new_folder') || trimmed(form, 'folder') || 'Unsorted',
  }
}

export function bookmarkAdd(form) {
  const folders = parseBookmarks(bookmarksText())
  const { bookmark, target, problem } = bookmarkFrom(form)

  if (problem) {
    return bookmarkPage({
      folders,
      folder: folders.find(candidate => candidate.title === trimmed(form, 'folder')),
      values: Object.fromEntries(form),
      said: notice(problem, 'problem'),
      status: 400,
    })
  }

  writeFileSync(bookmarksFile(), addBookmark(bookmarksText(), { folder: target, ...bookmark }))
  return redirect(`/admin/bookmarks/?added#${slugify(target)}`)
}

// The bookmark is found by its folder and place, and checked against the
// address it had when the form was made, in case the file changed meanwhile.
// drop: it is deleted, not changed.
export function bookmarkChange(form, drop) {
  const text    = bookmarksText()
  const folders = parseBookmarks(text)
  const folder  = folders.find(candidate => candidate.id === form.get('from'))
  const index   = Number(form.get('index'))
  const link    = folder?.links[index]

  // Whatever goes wrong, the form comes back with what was typed
  const back = problem => bookmarkPage({
    folders,
    folder,
    index: link ? index : undefined,
    values: Object.fromEntries(form),
    said: notice(problem, 'problem'),
    status: 400,
  })

  if (!link || link.url !== form.get('was')) {
    return back('Not saved: the bookmarks file changed since this form was opened. '
      + 'Open the bookmark again from its folder.')
  }

  if (drop) {
    if (!form.has('sure')) return back('Nothing was deleted.')

    writeFileSync(bookmarksFile(), replaceBookmark(text, link))
    return redirect(`/admin/bookmarks/?deleted#${folder.id}`)
  }

  const { bookmark, target, problem } = bookmarkFrom(form)
  if (problem) return back(problem)

  // Same folder: the lines are swapped in place. Another folder: taken out here, added there.
  writeFileSync(bookmarksFile(), slugify(target) === folder.id
    ? replaceBookmark(text, link, bookmark)
    : addBookmark(replaceBookmark(text, link), { folder: target, ...bookmark }))

  return redirect(`/admin/bookmarks/?saved#${slugify(target)}`)
}

export function bookmarksSave(form) {
  writeFileSync(bookmarksFile(), `${(form.get('text') || '').replace(/\r\n/g, '\n').trim()}\n`)
  return redirect('/admin/bookmarks/file?saved')
}
