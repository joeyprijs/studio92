/*
** ---------------------
** Title: links.mjs
** Description: The bookmarks and the music in the admin, which are kept
**              the same way: the list of a section's links, the form of
**              one link, and the whole file as one text. What a change
**              does to the file's lines is in links-file.mjs.
**              section: bookmarks or music, in every function here.
** ---------------------
*/
import { writeFileSync } from 'node:fs'
import { coverOf, everyLink, linkCount, linksByDate, parseLinks } from '../content.mjs'
import { NAV, folderPick, linkRow } from '../templates.mjs'
import { count, escape, hostOf, isDay, slugify, today } from '../text.mjs'
import { COVERED, fetchCover, moveCover, removeCover } from './covers.mjs'
import { area, deleteForm, editor, field, hidden, notice, saved, trimmed } from './form.mjs'
import { layout, listPane, page, redirect } from './layout.mjs'
import { addLink, linksFile, linksText, replaceLink } from './links-file.mjs'

// What one link is called in a section, and several of them
const WORDS = { bookmarks: ['bookmark', 'bookmarks'], music: ['link', 'links'] }

// The lines under the fields for your own remark on a link, and for its day
const REMARK = 'Why it is here: the text of its page. An empty line starts a new paragraph.'
const ADDED  = 'The list has the newest first. Without a day, it comes after the ones that have one.'
const COVER  = 'Its picture is fetched from there when this is saved: '
  + 'a cover, a still, or the page’s share picture.'

const title   = section => NAV.find(item => item.id === section).label
const capital = word => `${word[0].toUpperCase()}${word.slice(1)}`
const add     = section => `+ ${capital(WORDS[section][0])}`

// Where the form of a link is. A link is known by its folder and its place there.
const formOf = (section, folder, index) => `/admin/${section}/edit?folder=${folder.id}&index=${index}`

// Where the Edit button on the page of a link leads: its form, if there is such a link
export function linkEditor(section, slug) {
  const link = everyLink(parseLinks(linksText(section))).find(candidate => candidate.slug === slug)
  return link && formOf(section, link.folder, link.index)
}

/*
** Pages
** ---------------------
*/
// The site's own rows. Here a row leads to the form of its link. The row of
// the link a form is about is marked, and a new link starts in that folder.
function linksList(section, { folder, index } = {}) {
  const folders = parseLinks(linksText(section))
  const fresh   = `/admin/${section}/new${folder ? `?folder=${folder.id}` : ''}`

  const row = link => linkRow(link, {
    mark: link.folder.id === folder?.id && link.index === index ? ' aria-current="page"' : '',
    href: formOf(section, link.folder, link.index),
  })

  return listPane({
    title: title(section),
    total: count(linkCount(folders), 'link', 'links'),
    actions: [
      `<a class="tab" href="${fresh}">${add(section)}</a>`,
      `<a class="tab" href="/admin/${section}/file">The whole file</a>`,
    ],
    rows: linksByDate(folders).map(row),
    pick: folderPick(folders),
  })
}

// One page for a new link, an existing one, and one that could not be saved.
// link: the link as it is in the file, when the form is about one that exists.
function linkPage(section, { folders, folder, link, values, said = '', status = 200 }) {
  const [one] = WORDS[section]
  const index = link?.index

  // Which link the form is about: its folder, its place there, and the
  // address it had when the form was made
  const which = link ? { from: folder.id, index, was: values.was } : {}

  // A link can have a picture, which the address field says
  const pictured = COVERED.includes(section) ? COVER : ''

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
    title: link ? values.title || capital(one) : `New ${one}`,
    section,
    list: linksList(section, { folder, index }),
    crumbs: [section, ...(folder ? [folder.id] : []), link ? 'edit' : 'new'],
    main: `${said}
<form method="post" action="/admin/${section}/${link ? 'update' : 'add'}">
  ${hidden(which)}
  <p class="form_kind">${capital(one)}${link ? '' : ' · new'}</p>

  ${field('Address', 'url', values.url, 'type="url" required placeholder="https://" autofocus', pictured)}
  ${field('Title', 'title', values.title, 'placeholder="left empty, the address is used"')}
  ${where}
  ${field('Added', 'date', values.date, 'type="date"', ADDED)}
  ${editor('Note', 'note', values.note, { rows: 3, compact: true })}
  ${editor('Remark', 'remark', values.remark, { rows: 6, compact: true, help: REMARK })}

  <p class="form_actions">
    <button class="button button--primary" type="submit">${link ? 'Save' : 'Add'}</button>
    ${link ? `<a class="button" href="/${section}/${link.slug}/">View</a>` : ''}
    ${link ? `<a class="button" href="${escape(values.url)}">Open the link</a>` : ''}
  </p>
</form>
${link ? deleteForm(`/admin/${section}/delete`, which, one) : ''}`,
  }))
}

// A section opens on its first link, as it does on the site: that is "first"
export function linkForm(section, url, first = false) {
  const folders = parseLinks(linksText(section))
  const all     = linksByDate(folders)
  const gone    = url.searchParams.has('deleted') ? notice('Deleted.') : ''
  const given   = name => url.searchParams.get(name) || ''

  // A new link can arrive filled in, from a bookmark-bar button
  if (url.pathname.replace(/\/$/, '').endsWith('/new')) {
    const folder = folders.find(candidate => candidate.id === given('folder')) || folders[0]
    const values = { url: given('url'), title: given('title'), note: given('note'), date: today() }

    return linkPage(section, { folders, folder, values })
  }

  if (first && !all.length) {
    return page(200, layout({
      title: title(section),
      section,
      list: linksList(section),
      crumbs: [section],
      main: `${gone}
<p class="form_kind">${title(section)}</p>
<p>No ${WORDS[section][1]} yet. Start with the button above the list.</p>`,
    }))
  }

  const link = first
    ? all[0]
    : all.find(each => each.folder.id === given('folder') && each.index === Number(given('index')))

  if (!link) {
    return page(404, layout({
      title: 'Not found',
      section,
      list: linksList(section),
      crumbs: [section],
      main: notice(`That ${WORDS[section][0]} does not exist (any more).`, 'problem'),
    }))
  }

  const { url: address, title: name, date, note, remark } = link
  const missing = url.searchParams.has('nocover') ? notice('No picture could be fetched for this link.') : ''

  return linkPage(section, {
    folders,
    folder: link.folder,
    link,
    values: { url: address, title: name, date, note, remark, was: address },
    said: url.searchParams.has('saved') ? saved(false, `/${section}/${link.slug}/`) + missing : gone,
  })
}

// The whole file as one text, to move its lines about
export function linksWhole(section, url) {
  const view = `<a href="/${section}/">View the ${section} in the preview</a>`
  const many = WORDS[section][1]
  const help = 'To put folders in another order, or rename one, move the lines here. '
    + `A “## Name” line starts a folder. The ${many} are listed by their day, the newest first: `
    + 'the order of the lines only decides between two of one day.'
  const file = area(
    `${section}.md`, 'text', linksText(section), 'rows="24" autofocus', help, 'field_input--code',
  )

  return page(200, layout({
    title: `The ${section} file`,
    section,
    list: linksList(section),
    crumbs: [section, 'file'],
    main: `${url.searchParams.has('saved') ? notice(`Saved. ${view}`) : ''}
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
    link: {
      url,
      title:  trimmed(form, 'title') || hostOf(url),
      date:   isDay(trimmed(form, 'date')) ? trimmed(form, 'date') : '',
      note:   trimmed(form, 'note'),
      remark: trimmed(form, 'remark'),
    },
    target: trimmed(form, 'new_folder') || trimmed(form, 'folder') || 'Unsorted',
  }
}

// Writes the file, and leads to the form of the link that was saved: the
// last one with its address in its folder. A link of the music has a
// picture. It goes along when the link gets another address on the site
// (before: the link as it was), and is fetched when there is none yet or
// the link leads somewhere else.
async function save(section, text, target, url, before) {
  writeFileSync(linksFile(section), text)

  const inFolder = each => each.folder.id === slugify(target) && each.url === url
  const kept     = everyLink(parseLinks(text)).findLast(inFolder)

  if (!kept) return redirect(`/admin/${section}/`)

  let missing = ''

  if (COVERED.includes(section)) {
    if (before) moveCover(section, before.slug, kept.slug)

    // The picture of the place it led to before is not the picture of this one
    if (before && before.url !== url) removeCover(section, kept.slug)

    if (!coverOf(section, kept.slug)) {
      missing = (await fetchCover(section, kept.slug, url)).problem ? '&nocover' : ''
    }
  }

  return redirect(`${formOf(section, kept.folder, kept.index)}&saved${missing}`)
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

  return save(section, addLink(linksText(section), { folder: target, ...link }), target, link.url)
}

// The link is found by its folder and place, and checked against the
// address it had when the form was made, in case the file changed meanwhile.
// drop: it is deleted, not changed.
export function linkChange(section, form, drop) {
  const text    = linksText(section)
  const folders = parseLinks(text)
  const folder  = folders.find(candidate => candidate.id === form.get('from'))
  const index   = Number(form.get('index'))
  const link    = everyLink(folders).find(each => each.folder === folder && each.index === index)

  // Whatever goes wrong, the form comes back with what was typed
  const back = problem => linkPage(section, {
    folders,
    folder,
    link,
    values: Object.fromEntries(form),
    said: notice(problem, 'problem'),
    status: 400,
  })

  if (!link || link.url !== form.get('was')) {
    return back(`Not saved: the ${section} file changed since this form was opened. `
      + `Open the ${WORDS[section][0]} again from the list.`)
  }

  if (drop) {
    if (!form.has('sure')) return back('Nothing was deleted.')

    writeFileSync(linksFile(section), replaceLink(text, link))
    if (COVERED.includes(section)) removeCover(section, link.slug)

    return redirect(`/admin/${section}/?deleted`)
  }

  const { link: changed, target, problem } = linkFrom(form)
  if (problem) return back(problem)

  // Same folder: the lines are swapped in place. Another folder: taken out here, added there.
  const after = slugify(target) === folder.id
    ? replaceLink(text, link, changed)
    : addLink(replaceLink(text, link), { folder: target, ...changed })

  return save(section, after, target, changed.url, link)
}

export function linksSave(section, form) {
  writeFileSync(linksFile(section), `${(form.get('text') || '').replace(/\r\n/g, '\n').trim()}\n`)
  return redirect(`/admin/${section}/file?saved`)
}
