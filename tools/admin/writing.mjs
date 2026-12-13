/*
** ---------------------
** Title: writing.mjs
** Description: The writing in the admin: the list of entries, the form of
**              one entry, and what a save does to its file.
** ---------------------
*/
import { CATEGORIES, entryHref, read, readEntries, saveText } from '../content.mjs'
import { SITE } from '../site.mjs'
import { NAV, entryRow, sectionPick } from '../templates.mjs'
import { count, escape, fullDay, isDay, slugify, today } from '../text.mjs'
import {
  actions, deleteForm, details, editor, field, hidden, notice, saved, stylesheet, trimmed,
} from './form.mjs'
import { layout, listPane, page, redirect } from './layout.mjs'

// The site's own rows. Here a row leads to the entry's form. In a category,
// its own entries; else all of them, as on the site.
function writingList(current, category = '') {
  const all        = readEntries({ drafts: true })
  const entries    = category ? all.filter(entry => entry.category === category) : all
  const newestYear = entries[0]?.date.slice(0, 4)

  const row = entry => entryRow(entry, {
    newestYear,
    mark: entry.file === current ? ' aria-current="page"' : '',
    href: `/admin/writing/edit?file=${encodeURIComponent(entry.file)}`,
  })

  // The way to each category's entries, as on the site
  const counts = { writing: all.length }
  for (const id of CATEGORIES) counts[id] = all.filter(entry => entry.category === id).length
  const pick = sectionPick('writing', counts, category || 'writing', item => `/admin/${item.id}/`)

  // The choice says the category, so the title stays the writing's, as on the site
  const title = pick ? 'Writing' : NAV.find(item => item.id === category)?.label ?? 'Writing'

  return listPane({
    title,
    total: count(entries.length, 'entry', 'entries'),
    pick,
    actions: [
      `<a class="tab" href="/admin/writing/new${category ? `?category=${category}` : ''}">+ Entry</a>`,
      '<a class="tab" href="/admin/writing/categories/">Categories</a>',
    ],
    rows: entries.map(row),
  })
}

// The category an entry is in: none, or one site.json names
function categoryField(chosen = '') {
  const mark   = id => (id === chosen ? ' selected' : '')
  const option = ([id, label]) => `<option value="${id}"${mark(id)}>${escape(label)}</option>`
  const named  = Object.entries(SITE.writing ?? {})

  return `<label class="field">
    <span class="field_label">Category</span>
    <span class="field_select"><select class="field_input" name="category">`
    + `<option value="">None</option>${named.map(option).join('')}</select></span>
  </label>`
}

// One page for a new entry, an existing one, and one that could not be saved
function entryPage({ entry, values, said = '', status = 200, category = '' }) {
  const file  = entry ? entry.file : ''
  const date  = field('Date', 'date', values.date, 'type="date" required')
  const first = CATEGORIES.length ? date + categoryField(values.category) : date

  return page(status, layout({
    title: entry ? entry.title : 'New entry',
    section: category || 'writing',
    list: writingList(file, category),
    crumbs: ['writing', file || 'new'],
    main: `${said}
<form method="post" action="/admin/writing/save">
  ${hidden({ original: file })}
  <p class="form_kind">${entry ? `${fullDay(entry.date)}${entry.draft ? ' · Draft' : ''}` : 'New entry'}</p>

  ${field('Title', 'title', values.title, entry ? 'required' : 'required autofocus')}
  ${field('Lede', 'lede', values.lede, '', 'The line under the title')}
  ${editor('Text', 'body', values.body)}
  ${stylesheet(values.style)}

  ${details(first, values, '/writing/', 'entry')}

  ${actions(['<button class="button button--primary" type="submit">Save</button>',
    entry && `<a class="button" href="${entry.href}">View</a>`], values.draft)}
</form>
${entry ? deleteForm('/admin/writing/delete', { file }, 'entry') : ''}`,
  }))
}

// A section opens on its first entry, as it does on the site: that is "first".
// category: the category whose list stands beside the form, if one does.
export function entryForm(url, first = '', category = '') {
  const own   = category && readEntries({ drafts: true }).find(entry => entry.category === category)
  const file  = url.searchParams.get('file') || first || own?.file
  const gone  = url.searchParams.has('deleted') ? notice('Deleted.') : ''
  const entry = file && readEntries({ drafts: true }).find(candidate => candidate.file === file)

  if (file && !entry) {
    return page(404, layout({
      title: 'Not found',
      section: 'writing',
      list: writingList(),
      crumbs: ['writing'],
      main: notice('That entry does not exist (any more).', 'problem'),
    }))
  }

  if (entry) {
    const { head, body } = read('writing', `${file}.md`)

    return entryPage({
      entry,
      category,
      values: {
        ...head, body, date: entry.date, slug: entry.slug, draft: entry.draft, style: entry.style,
        category: entry.category,
      },
      said: url.searchParams.has('saved') ? saved(entry.draft, entry.href) : gone,
    })
  }

  // A new entry can arrive filled in, from a link or a bookmark-bar button
  const values = { date: today(), category: category || url.searchParams.get('category') || '' }
  for (const name of ['title', 'lede', 'body']) values[name] = url.searchParams.get(name) || ''

  return entryPage({ values, said: gone, category })
}

export function entrySave(form) {
  const entries  = readEntries({ drafts: true })
  const original = form.get('original') || ''
  const entry    = entries.find(candidate => candidate.file === original)
  const body     = form.get('body') || ''
  const date     = isDay(form.get('date') || '') ? form.get('date') : today()

  // An address you did not touch stays as it is. A new one is made from what
  // was typed for it, or else from the title, or else from the first words.
  const given = form.get('slug') || ''
  const words = given || form.get('title') || body.split(/\s+/).slice(0, 5).join(' ')
  const slug  = entry && given === entry.slug ? given : slugify(words) || 'entry'
  const stem  = `${form.has('draft') ? '_' : ''}${date}-${slug}`

  // Whatever goes wrong, the form comes back with what was typed
  const back = text => entryPage({
    entry,
    values: { ...Object.fromEntries(form), draft: form.has('draft') },
    said: notice(text, 'problem'),
    status: 400,
  })

  if (original && !entry) {
    return back('The entry you were editing is gone, so this was not saved. '
      + 'Save it again to keep it as a new entry.')
  }

  if (entries.some(candidate => candidate.slug === slug && candidate.file !== original)) {
    return back(`Not saved: another entry already has the address ${escape(slug)}. `
      + 'Change the address under Details.')
  }

  if (CATEGORIES.includes(slug)) {
    return back(`Not saved: ${entryHref({ slug })} is the address of the category of that name. `
      + 'Change the address under Details.')
  }

  // Start from the lines the file already has, so ones the form does not know are kept
  const head = entry ? read('writing', `${original}.md`).head : {}
  for (const name of ['title', 'lede', 'category']) {
    if (trimmed(form, name)) head[name] = trimmed(form, name)
    else delete head[name]
  }

  saveText('writing', stem, { head, body, style: form.get('style') || '' }, original || stem)

  return redirect(`/admin/writing/edit?file=${encodeURIComponent(stem)}&saved`)
}
