/*
** ---------------------
** Title: links.mjs
** Description: The bookmarks and the music in the admin, which are kept
**              the same way: the section's page of the site with a form
**              behind every link, the form itself, and the whole file as
**              one text. What a change does to the file's lines is in
**              links-file.mjs.
**              section: bookmarks or music, in every function here.
** ---------------------
*/
import { writeFileSync } from 'node:fs'
import { linkCount, parseLinks } from '../content.mjs'
import { NAV, folderRows, linksArticle } from '../templates.mjs'
import { count, escape, hostOf, slugify } from '../text.mjs'
import { area, deleteForm, editor, field, hidden, notice, trimmed } from './form.mjs'
import { layout, listPane, page, redirect } from './layout.mjs'
import { addLink, linksFile, linksText, replaceLink } from './links-file.mjs'

// What one link is called in a section, and several of them
const WORDS = { bookmarks: ['bookmark', 'bookmarks'], music: ['link', 'links'] }

const title   = section => NAV.find(item => item.id === section).label
const capital = word => `${word[0].toUpperCase()}${word.slice(1)}`
const add     = section => `+ ${capital(WORDS[section][0])}`
const view    = section => `<a href="/${section}/">View the ${section} in the preview</a>`

/*
** Pages
** ---------------------
*/
// The site's own rows. On the section's page a row shows its folder in
// place, as on the site (here). From a form it leads back to that page, and
// the folder the form is about is marked.
function linksList(section, { current = '', here = false } = {}) {
  const folders = parseLinks(linksText(section))

  const rows = here
    ? folderRows(folders)
    : folderRows(folders, {
      base: `/admin/${section}/`,
      mark: folder => (folder.id === current ? ' aria-current="true"' : ''),
    })

  return listPane({
    title: title(section),
    total: count(linkCount(folders), 'link', 'links'),
    actions: [
      `<a class="tab" href="/admin/${section}/new${current ? `?folder=${current}` : ''}">${add(section)}</a>`,
      `<a class="tab" href="/admin/${section}/file">The whole file</a>`,
    ],
    rows,
  })
}

// The section's page of the site, laid out by the site's own template. Here
// a link leads to its form, and every folder has a "new" beside it.
export function linksPage(section, url) {
  const folders = parseLinks(linksText(section))

  // "Added.", "Saved." or "Deleted.", after the change that led here
  const said = ['added', 'saved', 'deleted']
    .filter(word => url.searchParams.has(word))
    .map(word => notice(`${capital(word)}. ${view(section)}`))
    .join('')

  const none    = `No ${WORDS[section][1]} yet. Start with the button above the list.`
  const article = folders.length
    ? linksArticle(title(section), folders, {
      href: (link, folder, index) => `/admin/${section}/edit?folder=${folder.id}&index=${index}`,
      add:  folder => `<a class="tab" href="/admin/${section}/new?folder=${folder.id}">${add(section)}</a>`,
    })
    : `<h1>${title(section)}</h1>\n\n<p>${none}</p>`

  return page(200, layout({
    title: title(section),
    section,
    list: linksList(section, { here: true }),
    crumbs: [section],
    article: `<article class="prose bookmarks" id="all">\n${said}\n${article}\n</article>`,
  }))
}

// One page for a new link, an existing one, and one that could not be saved
function linkPage(section, { folders, folder, index, values, said = '', status = 200 }) {
  const [one]   = WORDS[section]
  const editing = index !== undefined

  // Which link the form is about: its folder, its place there, and the
  // address it had when the form was made
  const which = editing ? { from: folder.id, index, was: values.was } : {}

  // The folder it goes in: one there is, or a new one. With no folder yet,
  // the first one is named here.
  const chosen  = slugify(values.folder || folder?.title || '')
  const picked  = each => (each.id === chosen ? ' selected' : '')
  const options = folders.map(each => `<option${picked(each)}>${escape(each.title)}</option>`).join('')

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
    title: editing ? values.title || capital(one) : `New ${one}`,
    section,
    list: linksList(section, { current: folder?.id }),
    crumbs: [section, ...(folder ? [folder.id] : []), editing ? 'edit' : 'new'],
    main: `${said}
<form method="post" action="/admin/${section}/${editing ? 'update' : 'add'}">
  ${hidden(which)}
  <p class="form_kind">${capital(one)}${editing ? '' : ' · new'}</p>

  ${field('Address', 'url', values.url, 'type="url" required placeholder="https://" autofocus')}
  ${field('Title', 'title', values.title, 'placeholder="left empty, the address is used"')}
  ${where}
  ${editor('Note', 'note', values.note, { rows: 3, compact: true })}

  <p class="form_actions">
    <button class="button button--primary" type="submit">${editing ? 'Save' : 'Add'}</button>
    ${editing ? `<a class="button" href="${escape(values.url)}">Open the link</a>` : ''}
  </p>
</form>
${editing ? deleteForm(`/admin/${section}/delete`, which, one) : ''}`,
  }))
}

export function linkForm(section, url) {
  const folders = parseLinks(linksText(section))
  const folder  = folders.find(candidate => candidate.id === url.searchParams.get('folder'))

  // A new link can arrive filled in, from a bookmark-bar button
  if (url.pathname.replace(/\/$/, '').endsWith('/new')) {
    const given  = name => url.searchParams.get(name) || ''
    const values = { url: given('url'), title: given('title'), note: given('note') }

    return linkPage(section, { folders, folder: folder || folders[0], values })
  }

  const index = Number(url.searchParams.get('index'))
  const link  = folder?.links[index]

  if (!link) {
    return page(404, layout({
      title: 'Not found',
      section,
      list: linksList(section),
      crumbs: [section],
      main: notice(`That ${WORDS[section][0]} does not exist (any more).`, 'problem'),
    }))
  }

  return linkPage(section, { folders, folder, index, values: { ...link, was: link.url } })
}

// The whole file as one text, to move its lines about
export function linksWhole(section, url) {
  const many = WORDS[section][1]
  const help = `To put folders or ${many} in another order, or rename a folder, move the lines here. `
    + 'A “## Name” line starts a folder.'
  const file = area(
    `${section}.md`, 'text', linksText(section), 'rows="24" autofocus', help, 'field_input--code',
  )

  return page(200, layout({
    title: `The ${section} file`,
    section,
    list: linksList(section),
    crumbs: [section, 'file'],
    main: `${url.searchParams.has('saved') ? notice(`Saved. ${view(section)}`) : ''}
<form method="post" action="/admin/${section}/save">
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
// Reads the form of a link. A problem comes back as text.
function linkFrom(form) {
  let address
  try { address = new URL(trimmed(form, 'url')) } catch {}

  if (!address || !/^https?:$/.test(address.protocol)) {
    return { problem: 'Not saved: that address is not a full address. It should start with https://' }
  }

  const url = address.href

  return {
    link: { url, title: trimmed(form, 'title') || hostOf(url), note: trimmed(form, 'note') },
    target: trimmed(form, 'new_folder') || trimmed(form, 'folder') || 'Unsorted',
  }
}

export function linkAdd(section, form) {
  const folders = parseLinks(linksText(section))
  const { link, target, problem } = linkFrom(form)

  if (problem) {
    return linkPage(section, {
      folders,
      folder: folders.find(candidate => candidate.title === trimmed(form, 'folder')),
      values: Object.fromEntries(form),
      said: notice(problem, 'problem'),
      status: 400,
    })
  }

  writeFileSync(linksFile(section), addLink(linksText(section), { folder: target, ...link }))
  return redirect(`/admin/${section}/?added#${slugify(target)}`)
}

// The link is found by its folder and place, and checked against the
// address it had when the form was made, in case the file changed meanwhile.
// drop: it is deleted, not changed.
export function linkChange(section, form, drop) {
  const text    = linksText(section)
  const folders = parseLinks(text)
  const folder  = folders.find(candidate => candidate.id === form.get('from'))
  const index   = Number(form.get('index'))
  const link    = folder?.links[index]

  // Whatever goes wrong, the form comes back with what was typed
  const back = problem => linkPage(section, {
    folders,
    folder,
    index: link ? index : undefined,
    values: Object.fromEntries(form),
    said: notice(problem, 'problem'),
    status: 400,
  })

  if (!link || link.url !== form.get('was')) {
    return back(`Not saved: the ${section} file changed since this form was opened. `
      + `Open the ${WORDS[section][0]} again from its folder.`)
  }

  if (drop) {
    if (!form.has('sure')) return back('Nothing was deleted.')

    writeFileSync(linksFile(section), replaceLink(text, link))
    return redirect(`/admin/${section}/?deleted#${folder.id}`)
  }

  const { link: changed, target, problem } = linkFrom(form)
  if (problem) return back(problem)

  // Same folder: the lines are swapped in place. Another folder: taken out here, added there.
  writeFileSync(linksFile(section), slugify(target) === folder.id
    ? replaceLink(text, link, changed)
    : addLink(replaceLink(text, link), { folder: target, ...changed }))

  return redirect(`/admin/${section}/?saved#${slugify(target)}`)
}

export function linksSave(section, form) {
  writeFileSync(linksFile(section), `${(form.get('text') || '').replace(/\r\n/g, '\n').trim()}\n`)
  return redirect(`/admin/${section}/file?saved`)
}
