/*
** ---------------------
** Title: work.mjs
** Description: The work in the admin: the list of projects, the form of
**              one project, and what a save does to its file.
** ---------------------
*/
import { renameSync } from 'node:fs'
import { join } from 'node:path'
import { read, readWork, write } from '../content.mjs'
import { CONTENT } from '../site.mjs'
import { projectRow } from '../templates.mjs'
import { count, escape, slugify, today } from '../text.mjs'
import { deleteForm, details, editor, field, hidden, notice, saved, trimmed } from './form.mjs'
import { layout, listPane, page, redirect } from './layout.mjs'

// The number a file's name starts with: its place in the list
const workOrder = file => Number(file.match(/^_?(\d+)-/)?.[1] || 0)

// The site's own rows. Here a row leads to the project's form.
function workList(current) {
  const projects = readWork({ drafts: true })

  const row = project => projectRow(project, {
    mark: project.file === current ? ' aria-current="page"' : '',
    href: `/admin/work/edit?file=${encodeURIComponent(project.file)}`,
  })

  return listPane({
    title: 'Work',
    total: count(projects.length, 'project', 'projects'),
    actions: ['<a class="tab" href="/admin/work/new">+ Project</a>'],
    rows: projects.map(row),
  })
}

// One page for a new project, an existing one, and one that could not be saved
function workPage({ project, values, said = '', status = 200 }) {
  const file  = project ? project.file : ''
  const place = field('Place in the list', 'order', values.order, 'type="number" min="1" required')
  const date  = field('Published', 'date', values.date, 'type="date"',
    'The day that stands above its title. Without one, none is shown.')
  const hue   = field('Hue', 'hue', values.hue, 'type="number" min="0" max="360"',
    'Its own colour, a place on the colour wheel: 45 ember, 145 green, 250 blue, 285 violet')

  return page(status, layout({
    title: project ? project.title : 'New project',
    section: 'work',
    list: workList(file),
    crumbs: ['work', file || 'new'],
    main: `${said}
<form method="post" action="/admin/work/save">
  ${hidden({ original: file })}
  <p class="form_kind">Project${project ? (project.draft ? ' · Draft' : '') : ' · new'}</p>

  ${field('Title', 'title', values.title, project ? 'required' : 'required autofocus')}
  ${field('Lede', 'lede', values.lede, '', 'One line on what it is')}
  ${editor('Text', 'body', values.body, { folder: 'work' })}

  ${details(place + date + hue, values, '/work/', 'project')}

  <p class="form_actions">
    <button class="button button--primary" type="submit">Save</button>
    ${project ? `<a class="button" href="/work/${project.slug}/">View</a>` : ''}
  </p>
</form>
${project ? deleteForm('/admin/work/delete', { file }, 'project') : ''}`,
  }))
}

// A section opens on its first project, as it does on the site: that is "first"
export function workForm(url, first = '') {
  const projects = readWork({ drafts: true })
  const file     = url.searchParams.get('file') || first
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
  if (!project) return workPage({ values: { order: next, date: today() }, said: gone })

  const { head, body } = read('work', `${file}.md`)

  return workPage({
    project,
    values: { ...head, body, order: workOrder(file) || next, slug: project.slug, draft: project.draft },
    said: url.searchParams.has('saved') ? saved(project.draft, `/work/${project.slug}/`) : gone,
  })
}

export function workSave(form) {
  const folder   = join(CONTENT, 'work')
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

  // Start from the lines the file already has, so ones the form does not know are kept
  const head = project ? read('work', `${original}.md`).head : {}
  for (const name of ['title', 'lede', 'hue', 'date']) {
    if (trimmed(form, name)) head[name] = trimmed(form, name)
    else delete head[name]
  }

  // A new name moves the file first, and then it is written: see entrySave
  if (project && original !== stem) renameSync(join(folder, `${original}.md`), join(folder, `${stem}.md`))
  write(['work', `${stem}.md`], head, form.get('body') || '')

  return redirect(`/admin/work/edit?file=${encodeURIComponent(stem)}&saved`)
}
