/*
** ---------------------
** Title: notebook.mjs
** Description: The notebook in the admin: the list of entries, the form of
**              one entry, and what a save does to its file.
** ---------------------
*/
import { renameSync } from 'node:fs'
import { join } from 'node:path'
import { CONTENT, escape, read, readNotebook, slugify, today, write } from '../content.mjs'
import { deleteForm, details, editor, field, hidden, notice, saved, trimmed } from './form.mjs'
import { layout, listPane, page, redirect } from './layout.mjs'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const day     = iso => `${Number(iso.slice(8))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`
const fullDay = iso => `${day(iso)} ${iso.slice(0, 4)}`

function notebookList(current) {
  const entries = readNotebook({ drafts: true })

  const row = entry => {
    const href = `/admin/notebook/edit?file=${encodeURIComponent(entry.file)}`
    const mark = entry.file === current ? ' aria-current="page"' : ''

    return `<li>
            <a class="list_row" href="${href}"${mark}>
              ${entry.draft ? '<span class="list_kind">Draft</span>' : ''}
              <span class="list_title">${escape(entry.title)}</span>
              <span class="list_sub">${escape(entry.sub)}</span>
              <time class="list_meta" datetime="${entry.date}">${day(entry.date)}</time>
            </a>
          </li>`
  }

  return listPane({
    title: 'Notebook',
    total: `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`,
    actions: '<a class="tab" href="/admin/notebook/new">+ Entry</a>',
    rows: entries.map(row).join('\n          '),
  })
}

// One page for a new entry, an existing one, and one that could not be saved
function notebookPage({ entry, values, said = '', status = 200 }) {
  const file = entry ? entry.file : ''
  const date = field('Date', 'date', values.date, 'type="date" required')

  return page(status, layout({
    title: entry ? entry.title : 'New entry',
    section: 'notebook',
    list: notebookList(file),
    crumbs: ['notebook', file || 'new'],
    main: `${said}
<form method="post" action="/admin/notebook/save">
  ${hidden({ original: file })}
  <p class="form_kind">${entry ? `${fullDay(entry.date)}${entry.draft ? ' · Draft' : ''}` : 'New entry'}</p>

  ${field('Title', 'title', values.title, entry ? 'required' : 'required autofocus')}
  ${field('Lede', 'lede', values.lede, '', 'The line under the title')}
  ${editor('Text', 'body', values.body)}

  ${details(date, values, '/notebook/', 'entry')}

  <p class="form_actions">
    <button class="button button--primary" type="submit">Save</button>
    ${entry ? `<a class="button" href="/notebook/${entry.slug}/">View</a>` : ''}
  </p>
</form>
${entry ? deleteForm('/admin/notebook/delete', { file }, 'entry') : ''}`,
  }))
}

// A section opens on its first entry, as it does on the site: that is "first"
export function notebookForm(url, first = '') {
  const file  = url.searchParams.get('file') || first
  const gone  = url.searchParams.has('deleted') ? notice('Deleted.') : ''
  const entry = file && readNotebook({ drafts: true }).find(candidate => candidate.file === file)

  if (file && !entry) {
    return page(404, layout({
      title: 'Not found',
      section: 'notebook',
      list: notebookList(),
      crumbs: ['notebook'],
      main: notice('That entry does not exist (any more).', 'problem'),
    }))
  }

  if (entry) {
    const { head, body } = read('notebook', `${file}.md`)

    return notebookPage({
      entry,
      values: { ...head, body, date: entry.date, slug: entry.slug, draft: entry.draft },
      said: url.searchParams.has('saved') ? saved(entry.draft, `/notebook/${entry.slug}/`) : gone,
    })
  }

  // A new entry can arrive filled in, from a link or a bookmark-bar button
  const values = { date: today() }
  for (const name of ['title', 'lede', 'body']) values[name] = url.searchParams.get(name) || ''

  return notebookPage({ values, said: gone })
}

export function notebookSave(form) {
  const folder   = join(CONTENT, 'notebook')
  const entries  = readNotebook({ drafts: true })
  const original = form.get('original') || ''
  const entry    = entries.find(candidate => candidate.file === original)
  const body     = form.get('body') || ''
  const date     = /^\d{4}-\d{2}-\d{2}$/.test(form.get('date') || '') ? form.get('date') : today()

  // An address you did not touch stays as it is. A new one is made from what
  // was typed for it, or else from the title, or else from the first words.
  const given = form.get('slug') || ''
  const words = given || form.get('title') || body.split(/\s+/).slice(0, 5).join(' ')
  const slug  = entry && given === entry.slug ? given : slugify(words) || 'entry'
  const stem  = `${form.has('draft') ? '_' : ''}${date}-${slug}`

  // Whatever goes wrong, the form comes back with what was typed
  const back = text => notebookPage({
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
    return back(`Not saved: another entry already has the address /notebook/${escape(slug)}/. `
      + 'Change the address under Details.')
  }

  // Start from the lines the file already has, so ones the form does not know are kept
  const head = entry ? read('notebook', `${original}.md`).head : {}
  for (const name of ['title', 'lede']) {
    if (trimmed(form, name)) head[name] = trimmed(form, name)
    else delete head[name]
  }

  // A new name moves the file first, and then it is written. Writing the new
  // one and removing the old would remove both on a disk that does not tell
  // capitals apart, where two names can be one file.
  if (entry && original !== stem) renameSync(join(folder, `${original}.md`), join(folder, `${stem}.md`))
  write(['notebook', `${stem}.md`], head, body)

  return redirect(`/admin/notebook/edit?file=${encodeURIComponent(stem)}&saved`)
}
