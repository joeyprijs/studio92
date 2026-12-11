/*
** ---------------------
** Title: writing.mjs
** Description: The writing in the admin: the list of entries, the form of
**              one entry, and what a save does to its file.
** ---------------------
*/
import { renameSync } from 'node:fs'
import { join } from 'node:path'
import { read, readEntries, write, writeStyle } from '../content.mjs'
import { CONTENT } from '../site.mjs'
import { entryRow } from '../templates.mjs'
import { count, escape, fullDay, isDay, slugify, today } from '../text.mjs'
import { deleteForm, details, editor, field, hidden, notice, saved, stylesheet, trimmed } from './form.mjs'
import { layout, listPane, page, redirect } from './layout.mjs'

// The site's own rows. Here a row leads to the entry's form.
function writingList(current) {
  const entries    = readEntries({ drafts: true })
  const newestYear = entries[0]?.date.slice(0, 4)

  const row = entry => entryRow(entry, {
    newestYear,
    mark: entry.file === current ? ' aria-current="page"' : '',
    href: `/admin/writing/edit?file=${encodeURIComponent(entry.file)}`,
  })

  return listPane({
    title: 'Writing',
    total: count(entries.length, 'entry', 'entries'),
    actions: ['<a class="tab" href="/admin/writing/new">+ Entry</a>'],
    rows: entries.map(row),
  })
}

// One page for a new entry, an existing one, and one that could not be saved
function entryPage({ entry, values, said = '', status = 200 }) {
  const file = entry ? entry.file : ''
  const date = field('Date', 'date', values.date, 'type="date" required')

  return page(status, layout({
    title: entry ? entry.title : 'New entry',
    section: 'writing',
    list: writingList(file),
    crumbs: ['writing', file || 'new'],
    main: `${said}
<form method="post" action="/admin/writing/save">
  ${hidden({ original: file })}
  <p class="form_kind">${entry ? `${fullDay(entry.date)}${entry.draft ? ' · Draft' : ''}` : 'New entry'}</p>

  ${field('Title', 'title', values.title, entry ? 'required' : 'required autofocus')}
  ${field('Lede', 'lede', values.lede, '', 'The line under the title')}
  ${editor('Text', 'body', values.body)}
  ${stylesheet(values.style)}

  ${details(date, values, '/writing/', 'entry')}

  <p class="form_actions">
    <button class="button button--primary" type="submit">Save</button>
    ${entry ? `<a class="button" href="/writing/${entry.slug}/">View</a>` : ''}
  </p>
</form>
${entry ? deleteForm('/admin/writing/delete', { file }, 'entry') : ''}`,
  }))
}

// A section opens on its first entry, as it does on the site: that is "first"
export function entryForm(url, first = '') {
  const file  = url.searchParams.get('file') || first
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
      values: { ...head, body, date: entry.date, slug: entry.slug, draft: entry.draft, style: entry.style },
      said: url.searchParams.has('saved') ? saved(entry.draft, `/writing/${entry.slug}/`) : gone,
    })
  }

  // A new entry can arrive filled in, from a link or a bookmark-bar button
  const values = { date: today() }
  for (const name of ['title', 'lede', 'body']) values[name] = url.searchParams.get(name) || ''

  return entryPage({ values, said: gone })
}

export function entrySave(form) {
  const folder   = join(CONTENT, 'writing')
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
    return back(`Not saved: another entry already has the address /writing/${escape(slug)}/. `
      + 'Change the address under Details.')
  }

  // Start from the lines the file already has, so ones the form does not know are kept
  const head = entry ? read('writing', `${original}.md`).head : {}
  for (const name of ['title', 'lede']) {
    if (trimmed(form, name)) head[name] = trimmed(form, name)
    else delete head[name]
  }

  // A new name moves the file first, and then it is written. Writing the new
  // one and removing the old would remove both on a disk that does not tell
  // capitals apart, where two names can be one file.
  if (entry && original !== stem) renameSync(join(folder, `${original}.md`), join(folder, `${stem}.md`))
  write(['writing', `${stem}.md`], head, body)
  writeStyle('writing', stem, form.get('style') || '', entry ? original : stem)

  return redirect(`/admin/writing/edit?file=${encodeURIComponent(stem)}&saved`)
}
