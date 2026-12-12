/*
** ---------------------
** Title: favorites.mjs
** Description: The kinds of favorites in the admin: the links, the music,
**              and any you add, such as books or films. Which kinds there
**              are, in what order and by what name, is said in
**              content/site.json under "favorites"; each kind's links are
**              in the file named after it, in content/favorites/
**              (links.mjs). A kind is added
**              with a name, which also makes its address, renamed by its
**              name alone, and deleted only once it holds no links.
**              The preview starts again when site.json changes (dev.mjs),
**              so a kind that was added is there in the menu straight away.
** ---------------------
*/
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { kindFolder, kindHref, linkCount, parseLinks } from '../content.mjs'
import { CONTENT, SITE } from '../site.mjs'
import { NAV } from '../templates.mjs'
import { count, escape, slugify } from '../text.mjs'
import { deleteForm, field, hidden, notice, trimmed } from './form.mjs'
import { layout, listPane, page } from './layout.mjs'
import { linksFile, linksText } from './links-file.mjs'

const SETTINGS = join(CONTENT, 'site.json')

// Addresses a kind cannot have: the other sections' in the admin, and the list of every favorite
const TAKEN = ['colophon', 'all']

const ADDRESS = 'Its address is made of it, as /favorites/books/ for Books, '
  + 'and stays when you rename it later.'

// Your site.json as it is, with the kinds as they are now
function settings() {
  const own = existsSync(SETTINGS) ? JSON.parse(readFileSync(SETTINGS, 'utf8')) : {}
  return { ...own, favorites: own.favorites ?? SITE.favorites ?? {}, descriptions: own.descriptions ?? {} }
}

const store = values => writeFileSync(SETTINGS, `${JSON.stringify(values, null, 2)}\n`)

const linksIn = id => linkCount(parseLinks(linksText(id)))

/*
** Pages
** ---------------------
*/
// The kinds, each by its name and how many links it holds. A row leads to its form.
function kindsList(current) {
  const row = ([id, label]) => `<a class="list_row" href="/admin/favorites/edit?kind=${id}"${
    id === current ? ' aria-current="page"' : ''}>
  <span class="list_title">${escape(label)}</span>
  <span class="list_meta">${linksIn(id)}</span>
</a>`
  const kinds = Object.entries(settings().favorites)

  return listPane({
    title: 'Favorites',
    total: count(kinds.length, 'kind', 'kinds'),
    actions: ['<a class="tab" href="/admin/favorites/new">+ Kind</a>'],
    rows: kinds.map(row),
  })
}

// One page for a new kind and one that exists (kind: its address). said: what a save had to say.
export function favoritesPage(url, { kind = url.searchParams.get('kind'), said = '', status = 200 } = {}) {
  const { favorites, descriptions } = settings()
  const fresh = url.pathname.endsWith('/new') || !Object.keys(favorites).length
  const id    = fresh ? '' : favorites[kind] ? kind : Object.keys(favorites)[0]
  const label = fresh ? '' : favorites[id]
  const links = id ? linksIn(id) : 0

  const held    = `It holds ${count(links, 'link', 'links')}. A kind can be deleted once it is empty.`
  const removal = links
    ? `<p class="field_hint">${held}</p>`
    : deleteForm('/admin/favorites/delete', { kind: id }, 'kind')

  return page(status, layout({
    title: fresh ? 'New kind' : label,
    section: 'favorites',
    crumbs: ['favorites', ...(id ? [id] : [])],
    list: kindsList(id),
    main: `${said}
<form method="post" action="/admin/favorites/save">
  ${hidden(id ? { kind: id } : {})}
  <p class="form_kind">Kind of favorites${fresh ? ' · new' : ''}</p>

  ${field('Name', 'name', label, 'required autofocus placeholder="Books"',
    fresh ? ADDRESS : `At ${kindHref(id)}`)}
  ${field('Description', 'description', descriptions[id], '', 'Shown by search engines, not on the page')}

  <p class="form_actions">
    <button class="button button--primary" type="submit">Save</button>
    ${id ? `<a class="button" href="/admin/${id}/">Its links</a>` : ''}
  </p>
</form>
${id ? removal : ''}`,
  }))
}

// After a change to site.json the preview starts again, with the change. This
// page waits for it, then goes on to where it leads.
function restarting(to, what) {
  return page(200, layout({
    title: 'Saving',
    section: 'favorites',
    crumbs: ['favorites'],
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
// A new kind gets its address from its name; one that exists keeps its own
export function favoritesSave(url, form) {
  const values = settings()
  const name   = trimmed(form, 'name')
  const kind   = trimmed(form, 'kind')
  const id     = kind || slugify(name)
  const back   = problem => favoritesPage(url, { kind, said: notice(problem, 'problem'), status: 400 })

  if (!name) return back('A kind needs a name.')
  if (kind && !values.favorites[kind]) return back('That kind does not exist (any more).')
  if (!kind && !id) return back('That name makes no address. Use some letters or numbers.')

  const taken = TAKEN.includes(id) || NAV.some(item => item.id === id)
  if (!kind && (taken || values.favorites[id])) {
    return back(`The address ${kindHref(id)} is taken. Try another name.`)
  }

  values.favorites[id] = name

  if (trimmed(form, 'description')) values.descriptions[id] = trimmed(form, 'description')
  else delete values.descriptions[id]

  store(values)
  mkdirSync(join(CONTENT, 'favorites'), { recursive: true })
  if (!existsSync(linksFile(id))) writeFileSync(linksFile(id), '')

  return restarting(kind ? `/admin/favorites/edit?kind=${id}` : `/admin/${id}/`, `Saved ${name}.`)
}

// Only an empty kind goes, with its file and its folder of pictures, and only with the box ticked
export function favoritesDelete(url, form) {
  const values = settings()
  const kind   = trimmed(form, 'kind')
  const name   = values.favorites[kind]

  if (!name || linksIn(kind) || !form.get('sure')) return favoritesPage(url, { kind, status: 400 })

  delete values.favorites[kind]
  delete values.descriptions[kind]
  store(values)

  rmSync(linksFile(kind), { force: true })

  const pictures = kindFolder(kind)
  if (existsSync(pictures) && !readdirSync(pictures).length) rmSync(pictures, { recursive: true })

  return restarting('/admin/favorites/', `Deleted ${name}.`)
}
