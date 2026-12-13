/*
** ---------------------
** Title: groups.mjs
** Description: The sections that stand a step in under another, in the
**              admin: the kinds of favorites (the links, the music, and
**              any you add, such as books) and the categories of the
**              writing and of the work. Which there are, in what order
**              and by what name, is said in content/site.json, under
**              "favorites", "writing" and "work". A kind's links are in
**              the file named after it, in content/favorites/ (links.mjs);
**              an entry or a project names its category in its header
**              (writing.mjs, work.mjs).
**              One is added with a name, which also makes its address,
**              renamed by its name alone, and deleted only once it holds
**              nothing. The preview starts again when site.json changes
**              (dev.mjs), so one that was added is there in the menu
**              straight away.
** ---------------------
*/
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { kindFolder, kindHref, linkCount, parseLinks, readEntries, readWork } from '../content.mjs'
import { CONTENT, SITE } from '../site.mjs'
import { NAV } from '../templates.mjs'
import { count, escape, slugify } from '../text.mjs'
import { actions, deleteForm, field, hidden, notice, trimmed } from './form.mjs'
import { layout, listPane, page } from './layout.mjs'
import { linksFile, linksText } from './links-file.mjs'

const SETTINGS = join(CONTENT, 'site.json')

const SEARCH = 'Shown by search engines, not on the page'

// Addresses none can have: the admin's own pages, and the list of every item
const TAKEN = ['colophon', 'publish', 'edit', 'all']

// A category's entries or projects (read: how its section is read), and whether one has this address
const within  = (read, id) => read({ drafts: true }).filter(item => item.category === id).length
const claimed = (read, id) => read({ drafts: true }).some(item => item.slug === id)

// What differs between the three: where they are kept and shown, what they are
// called, what they hold, and what comes and goes with one besides its name.
export const GROUPS = {
  favorites: {
    base:    '/admin/favorites',
    section: 'favorites',
    title:   'Favorites',
    kicker:  'Kind of favorites',
    one:     'kind',
    many:    'kinds',
    add:     '+ Kind',
    example: 'Books',
    holds:   ['link', 'links'],
    open:    'Its links',
    href:    kindHref,
    held:    id => linkCount(parseLinks(linksText(id))),
    taken:   () => false,
    made:    id => {
      mkdirSync(join(CONTENT, 'favorites'), { recursive: true })
      if (!existsSync(linksFile(id))) writeFileSync(linksFile(id), '')
    },
    gone:    id => {
      rmSync(linksFile(id), { force: true })
      const pictures = kindFolder(id)
      if (existsSync(pictures) && !readdirSync(pictures).length) rmSync(pictures, { recursive: true })
    },
  },
  writing: {
    base:    '/admin/writing/categories',
    section: 'writing',
    title:   'Categories',
    kicker:  'Category of writing',
    one:     'category',
    many:    'categories',
    add:     '+ Category',
    example: 'Notes',
    holds:   ['entry', 'entries'],
    open:    'Its entries',
    href:    id => `/writing/${id}/`,
    held:    id => within(readEntries, id),
    taken:   id => claimed(readEntries, id), // its /writing/id/
    made:    () => {},
    gone:    () => {},
  },
  work: {
    base:    '/admin/work/categories',
    section: 'work',
    title:   'Categories',
    kicker:  'Category of work',
    one:     'category',
    many:    'categories',
    add:     '+ Category',
    example: 'Software',
    holds:   ['project', 'projects'],
    open:    'Its projects',
    href:    id => `/work/${id}/`,
    held:    id => within(readWork, id),
    taken:   id => claimed(readWork, id), // its /work/id/
    made:    () => {},
    gone:    () => {},
  },
}

// Your site.json as it is, with this group as it is now
function settings(key) {
  const own = existsSync(SETTINGS) ? JSON.parse(readFileSync(SETTINGS, 'utf8')) : {}
  return { ...own, [key]: own[key] ?? SITE[key] ?? {}, descriptions: own.descriptions ?? {} }
}

const store = values => writeFileSync(SETTINGS, `${JSON.stringify(values, null, 2)}\n`)

/*
** Pages
** ---------------------
*/
// Each by its name and how much it holds. A row leads to its form.
function groupList(key, current) {
  const group = GROUPS[key]
  const row   = ([id, label]) => `<a class="list_row" href="${group.base}/edit?id=${id}"${
    id === current ? ' aria-current="page"' : ''}>
  <span class="list_title">${escape(label)}</span>
  <span class="list_meta">${group.held(id)}</span>
</a>`
  const all = Object.entries(settings(key)[key])

  return listPane({
    title: group.title,
    total: count(all.length, group.one, group.many),
    actions: [`<a class="tab" href="${group.base}/new">${group.add}</a>`],
    rows: all.map(row),
  })
}

// One page for a new one and one that exists (id: its address). said: what a save had to say.
export function groupPage(key, url, options = {}) {
  const { id: asked = url.searchParams.get('id'), said = '', status = 200 } = options
  const group  = GROUPS[key]
  const values = settings(key)
  const named  = values[key]
  const fresh  = url.pathname.endsWith('/new') || !Object.keys(named).length
  const id     = fresh ? '' : named[asked] ? asked : Object.keys(named)[0]
  const label  = fresh ? '' : named[id]
  const held   = id ? group.held(id) : 0

  const address = `Its address is made of it, as ${group.href(slugify(group.example))} for ${group.example}, `
    + 'and stays when you rename it later.'
  const holding = `It holds ${count(held, ...group.holds)}. A ${group.one} can be deleted once it is empty.`
  const removal = held
    ? `<p class="field_hint">${holding}</p>`
    : deleteForm(`${group.base}/delete`, { id }, group.one)

  return page(status, layout({
    title: fresh ? `New ${group.one}` : label,
    section: group.section,
    crumbs: [key, id || 'new'],
    list: groupList(key, id),
    main: `${said}
<form method="post" action="${group.base}/save">
  ${hidden(id ? { id } : {})}
  <p class="form_kind">${group.kicker}${fresh ? ' · new' : ''}</p>

  ${field('Name', 'name', label, `required${fresh ? ' autofocus' : ''} placeholder="${group.example}"`,
    fresh ? address : `At ${group.href(id)}`)}
  ${field('Description', 'description', values.descriptions[id], '', SEARCH)}

  ${actions(['<button class="button button--primary" type="submit">Save</button>',
    id && `<a class="button" href="/admin/${id}/">${group.open}</a>`])}
</form>
${id ? removal : ''}`,
  }))
}

// After a change to site.json the preview starts again, with the change. This
// page waits for it, then goes on to where it leads.
function restarting(key, to, what) {
  return page(200, layout({
    title: 'Saving',
    section: GROUPS[key].section,
    crumbs: [key],
    main: `${notice(`${escape(what)} The admin starts again with it…`)}
<script type="module">
  const next = async () => {
    try {
      if ((await fetch('${to}', { cache: 'no-store' })).ok) return location.replace('${to}')
    } catch {}
    setTimeout(next, 400)
  }

  setTimeout(next, 1000)
</script>`,
  }))
}

/*
** Saving
** ---------------------
*/
// A new one gets its address from its name; one that exists keeps its own
export function groupSave(key, url, form) {
  const group  = GROUPS[key]
  const values = settings(key)
  const name   = trimmed(form, 'name')
  const asked  = trimmed(form, 'id')
  const id     = asked || slugify(name)
  const back   = problem => groupPage(key, url, { id: asked, said: notice(problem, 'problem'), status: 400 })

  if (!name) return back(`A ${group.one} needs a name.`)
  if (asked && !values[key][asked]) return back(`That ${group.one} does not exist (any more).`)
  if (!asked && !id) return back('That name makes no address. Use some letters or numbers.')

  const taken = TAKEN.includes(id) || NAV.some(item => item.id === id) || group.taken(id)
  if (!asked && (taken || values[key][id])) {
    return back(`The address ${group.href(id)} is taken. Try another name.`)
  }

  values[key][id] = name

  if (trimmed(form, 'description')) values.descriptions[id] = trimmed(form, 'description')
  else delete values.descriptions[id]

  store(values)
  group.made(id)

  return restarting(key, asked ? `${group.base}/edit?id=${id}` : `/admin/${id}/`, `Saved ${name}.`)
}

// Only an empty one goes, with what came with it, and only with the box ticked
export function groupDelete(key, url, form) {
  const group  = GROUPS[key]
  const values = settings(key)
  const id     = trimmed(form, 'id')
  const name   = values[key][id]

  if (!name || group.held(id) || !form.get('sure')) return groupPage(key, url, { id, status: 400 })

  delete values[key][id]
  delete values.descriptions[id]
  store(values)
  group.gone(id)

  return restarting(key, `${group.base}/`, `Deleted ${name}.`)
}
