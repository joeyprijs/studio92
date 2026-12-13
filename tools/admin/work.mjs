/*
** ---------------------
** Title: work.mjs
** Description: The work in the admin: the list of projects, the form of
**              one project, and what a save does to its file.
** ---------------------
*/
import { CATEGORIES, categoryCounts, itemHref, read, readWork, saveText } from '../content.mjs'
import { newestOf, projectRow, sectionPick } from '../templates.mjs'
import { count, escape, slugify, today } from '../text.mjs'
import {
  actions, categoryField, deleteForm, details, editor, field, hidden, notice, saved, stylesheet, trimmed,
} from './form.mjs'
import { layout, listPane, page, redirect } from './layout.mjs'

// The number a file's name starts with: its place in the list
const workOrder = file => Number(file.match(/^_?(\d+)-/)?.[1] || 0)

// The site's own rows. Here a row leads to the project's form. In a
// category, its own projects; else all of them, as on the site.
function workList(current, category = '') {
  const all      = readWork({ drafts: true })
  const projects = category ? all.filter(project => project.category === category) : all

  const row = project => projectRow(project, {
    newestYear: newestOf(projects),
    within: category,
    mark: project.file === current ? ' aria-current="page"' : '',
    href: `/admin/work/edit?file=${encodeURIComponent(project.file)}`,
  })

  // The way to each category's projects, as on the site
  const counts = { work: all.length, ...categoryCounts('work', all) }
  const pick   = sectionPick('work', counts, category || 'work', item => `/admin/${item.id}/`)

  // The choice says the category, so the title stays the work's, as on the site
  return listPane({
    title: 'Work',
    total: count(projects.length, 'project', 'projects'),
    pick,
    actions: [
      `<a class="tab" href="/admin/work/new${category ? `?category=${category}` : ''}">+ Project</a>`,
      '<a class="tab" href="/admin/work/categories/">Categories</a>',
    ],
    rows: projects.map(row),
  })
}

// One page for a new project, an existing one, and one that could not be saved
function workPage({ project, values, said = '', status = 200, category = '' }) {
  const file  = project ? project.file : ''
  const place = field('Place in the list', 'order', values.order, 'type="number" min="1" required')
  const date  = field('Published', 'date', values.date, 'type="date"',
    'It stands above the title, and its week is the bright one in the ribbon.')

  return page(status, layout({
    title: project ? project.title : 'New project',
    section: category || 'work',
    list: workList(file, category),
    crumbs: ['work', file || 'new'],
    main: `${said}
<form method="post" action="/admin/work/save">
  ${hidden({ original: file })}
  <p class="form_kind">Project${project ? (project.draft ? ' · Draft' : '') : ' · new'}</p>

  ${field('Title', 'title', values.title, project ? 'required' : 'required autofocus')}
  ${field('Lede', 'lede', values.lede, '', 'One line on what it is')}
  ${field('Link', 'url', values.url, 'type="url" placeholder="https://"',
    'Where it can be had, such as a download. The page ends with a button to it, as a favorite’s does.')}
  ${editor('Text', 'body', values.body, { folder: 'work' })}
  ${stylesheet(values.style)}

  ${details(place + date + categoryField('work', values.category), values, '/work/', 'project')}

  ${actions(['<button class="button button--primary" type="submit">Save</button>',
    project && `<a class="button" href="${project.href}">View</a>`], values.draft)}
</form>
${project ? deleteForm('/admin/work/delete', { file }, 'project') : ''}`,
  }))
}

// A section opens on its first project, as it does on the site: that is "first".
// category: the category whose list stands beside the form, if one does.
export function workForm(url, first = '', category = '') {
  const projects = readWork({ drafts: true })
  const own      = category && projects.find(project => project.category === category)
  const file     = url.searchParams.get('file') || first || own?.file
  const gone     = url.searchParams.has('deleted') ? notice('Deleted.') : ''
  const project  = file && projects.find(candidate => candidate.file === file)

  if (file && !project) {
    return page(404, layout({
      title: 'Not found',
      section: 'work',
      list: workList(),
      crumbs: ['work'],
      main: notice('That project does not exist (any more).', 'problem'),
    }))
  }

  // A new project goes after the last one, and is published today
  const next = Math.max(0, ...projects.map(candidate => workOrder(candidate.file))) + 1
  if (!project) {
    const into = category || url.searchParams.get('category') || ''
    return workPage({ values: { order: next, date: today(), category: into }, said: gone, category })
  }

  const { head, body } = read('work', `${file}.md`)

  return workPage({
    project,
    values: {
      ...head, body, order: workOrder(file) || next, slug: project.slug, draft: project.draft,
      style: project.style, category: project.category,
    },
    category,
    said: url.searchParams.has('saved') ? saved(project.draft, project.href) : gone,
  })
}

export function workSave(form) {
  const projects = readWork({ drafts: true })
  const original = form.get('original') || ''
  const project  = projects.find(candidate => candidate.file === original)
  const order    = String(Math.max(1, parseInt(form.get('order'), 10) || 1)).padStart(2, '0')

  // An address you did not touch stays as it is. A new one is made from what
  // was typed for it, or else from the title.
  const given = form.get('slug') || ''
  const words = given || form.get('title') || ''
  const slug  = project && given === project.slug ? given : slugify(words) || 'project'
  const stem  = `${form.has('draft') ? '_' : ''}${order}-${slug}`

  // Whatever goes wrong, the form comes back with what was typed
  const back = text => workPage({
    project,
    values: { ...Object.fromEntries(form), draft: form.has('draft') },
    said: notice(text, 'problem'),
    status: 400,
  })

  if (original && !project) {
    return back('The project you were editing is gone, so this was not saved. '
      + 'Save it again to keep it as a new project.')
  }

  if (projects.some(candidate => candidate.slug === slug && candidate.file !== original)) {
    return back(`Not saved: another project already has the address /work/${escape(slug)}/. `
      + 'Change the address under Details.')
  }

  if (CATEGORIES.work.includes(slug)) {
    return back(`Not saved: ${itemHref('work', { slug })} is the address of the category of that name. `
      + 'Change the address under Details.')
  }

  // Start from the lines the file already has, so ones the form does not know are kept
  const head = project ? read('work', `${original}.md`).head : {}
  for (const name of ['title', 'lede', 'url', 'date', 'category']) {
    if (trimmed(form, name)) head[name] = trimmed(form, name)
    else delete head[name]
  }

  const text = { head, body: form.get('body') || '', style: form.get('style') || '' }
  saveText('work', stem, text, original || stem)

  return redirect(`/admin/work/edit?file=${encodeURIComponent(stem)}&saved`)
}
