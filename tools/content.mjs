/*
** ---------------------
** Title: content.mjs
** Description: Reads the content folder. What you write comes out as plain
**              data; pages.mjs and templates.mjs turn that data into pages.
**              Also writes a file back, for the admin.
** ---------------------
*/
import {
  existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync,
} from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { inline, markdown, pictureSize } from './markdown.mjs'
import { CONTENT, SITE, dotted } from './site.mjs'
import { hostOf, isDay, isoDay, plain, slugify } from './text.mjs'

/*
** Files
** ---------------------
*/
// A file is an optional header between two --- lines, then the text. A missing file reads as empty.
export function read(...path) {
  const file  = join(CONTENT, ...path)
  const text  = existsSync(file) ? readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : ''
  const match = text.match(/^---\n([\s\S]*?)\n---\n?/)
  const head  = {}

  for (const line of match ? match[1].split('\n') : []) {
    const colon = line.indexOf(':')
    if (colon > 0) head[line.slice(0, colon).trim()] = line.slice(colon + 1).trim()
  }

  return { head, body: (match ? text.slice(match[0].length) : text).trim() }
}

// The other way round: header lines and text back into a file
export function write(path, head, body) {
  // A line of the header stays one line, whatever was typed
  const oneLine = value => String(value).replace(/\s*\n\s*/g, ' ').trim()

  const file  = join(CONTENT, ...path)
  const lines = Object.entries(head).map(([key, value]) => `${key}: ${oneLine(value)}`.trimEnd())
  const text  = body.replace(/\r\n/g, '\n').trim()

  // A text that starts with a rule of its own gets a header too, an empty
  // one: without it that rule would be read as the start of a header
  const header = lines.length || text.startsWith('---') ? `---\n${lines.join('\n')}\n---\n` : ''
  const after  = header && text ? '\n' : '' // an empty line between the two, when there are two

  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text ? `${header}${after}${text}\n` : header)
}

// What may lie beside an entry, with its name: its own design, and its picture
export const COVER_KINDS = ['jpg', 'png', 'webp']
const BESIDE = ['css', ...COVER_KINDS]

// An entry and what lies beside it are kept as one: the admin saves, moves
// and removes them together. file: where it is in content/, without .md, as
// writing/type/2026-12-04-a-title. was: where it was, when it moves.
export function saveText(file, { head, body, style }, was = file) {
  const at = (name, kind) => join(CONTENT, `${name}.${kind}`)

  // A new name moves the files first, and then the text is written. Writing
  // the new one and removing the old would remove both on a disk that does
  // not tell capitals apart, where two names can be one file.
  if (was !== file) {
    mkdirSync(dirname(at(file, 'md')), { recursive: true })

    for (const kind of ['md', ...BESIDE]) {
      if (existsSync(at(was, kind))) renameSync(at(was, kind), at(file, kind))
    }
  }

  write([`${file}.md`], head, body)

  // The stylesheet is gone when there is nothing in it
  rmSync(at(file, 'css'), { force: true })
  if (style.trim()) write([`${file}.css`], {}, style)
}

export function removeText(file) {
  for (const kind of ['md', ...BESIDE]) rmSync(join(CONTENT, `${file}.${kind}`), { force: true })
}

// Files in content/ that are not content: the settings, and the addresses entries had
const SETTINGS = ['site.json', 'addresses.json']

// The day the content last changed: that of its newest file. A draft counts
// only where drafts are shown, so a draft never changes the published site.
export function lastChange({ drafts = false } = {}) {
  const times = readdirSync(CONTENT, { recursive: true })
    .filter(name => !dotted(name) && !SETTINGS.includes(name))
    .filter(name => drafts || !basename(name).startsWith('_'))
    .map(name => statSync(join(CONTENT, name)))
    .filter(file => file.isFile())
    .map(file => file.mtimeMs)

  return isoDay(new Date(Math.max(...times)))
}

/*
** Folders
** Description: The site is the folders in content/, as deep as you like.
**              Each has an address made of its path, /writing/type/, and
**              a list there of everything in it and in the folders under
**              it, the newest first. The folders at the top are the
**              sections of the menu, and each folder in it a row under
**              its own. They stand in the order folder.md gives them
**              (order: 1 first), and those without one after them, by name.
**              A folder is called by its name on disk: the-site is The
**              site. A folder.md in it may name it otherwise (title), say
**              a line about it for search engines (description), and give
**              its place among the folders beside it (order).
** ---------------------
*/
// Names a folder at the top may not have: those of the site's own pages
// and files, and those the admin uses for its own pages.
export const RESERVED = [
  'about', 'admin', 'all', 'assets', 'colophon', 'edit', 'entry', 'feed', 'folder', 'publish', 'settings',
  'upload',
]

// What a folder is called when nothing says otherwise: the-site is The site
export const nameOf = slug => slug.replace(/-/g, ' ').replace(/^./, letter => letter.toUpperCase())

// The folders in a folder of content/ (path: '' for content/ itself). A
// folder's name is its address, so it is written as an address is.
function foldersIn(path, warn) {
  const names = readdirSync(join(CONTENT, path), { withFileTypes: true })
    .filter(item => item.isDirectory() && !dotted(item.name))
    .map(item => item.name)

  return names.filter(name => {
    if (slugify(name) === name) return true

    const where = path ? `${path}/${name}` : name
    warn(`${where}/ is skipped: name it as an address, as ${slugify(name) || 'notes'}`)
    return false
  })
}

/*
** Entries
** Description: An entry is a file in a folder, as
**              writing/type/2026-12-04-a-title.md. The name gives the date
**              and the address, /writing/a-title/: the folder at the top
**              and the name, so it stays where it is when the file moves
**              to another folder. It is also shown in each folder it is
**              in, with that folder's list (/writing/type/a-title/: see
**              placesOf). The header gives
**              a title, a lede (the line under it), and an url, where
**              what it is about can be had: a link that is kept, or a
**              download. Its page ends with the button to it. The text
**              is Markdown, and says what you have to say about it.
**              A name that starts with _ is a draft.
**              Beside it, with its name, may lie a stylesheet: the entry's
**              own design, with the whole window (see render() in
**              templates.mjs). And a picture (.jpg, .png, .webp): what the
**              url leads to, the cover of a record or the still of a
**              video. The admin fetches one when an entry with an url is saved.
** ---------------------
*/
function readEntry(folder, name, warn) {
  const where = `${folder.path}/${name}`
  const match = name.match(/^(_?)(\d{4}-\d{2}-\d{2})-(.+)\.md$/)

  if (!match) {
    warn(`${where} is skipped: name it like 2026-12-04-a-title.md`)
    return
  }

  const [, draft, date, slug] = match

  if (!isDay(date)) {
    warn(`${where} is skipped: ${date} is not a date`)
    return
  }

  const stem = name.slice(0, -3)
  const file = `${folder.path}/${stem}`
  const { head, body } = read(`${file}.md`)
  const lede = inline(head.lede)

  if (!head.title) warn(`${where} has no title`)

  let host = ''
  try {
    host = head.url ? hostOf(head.url) : ''
  } catch {
    warn(`${where} has an url that is not a full address`)
  }

  return {
    file, stem, slug, date, draft: Boolean(draft), folder,
    href: `${topOf(folder).href}${slug}/`,
    title: head.title || slug, lede, sub: plain(lede),
    url: host ? head.url : '', host,
    html: markdown(body, folder.href),
    style: read(`${file}.css`).body,
    cover: coverOf(file, folder.href),
  }
}

// The picture beside an entry, if there is one: where it is on the site, and how large
function coverOf(file, href) {
  const kind = COVER_KINDS.find(each => existsSync(join(CONTENT, `${file}.${each}`)))
  const size = kind && pictureSize(join(CONTENT, `${file}.${kind}`))

  return size ? { src: `${href}${basename(file)}.${kind}`, width: size[0], height: size[1] } : null
}

// The folder at the top that a folder is in, or the folder itself
export const topOf = folder => (folder.parent ? topOf(folder.parent) : folder)

// Where an entry is on the site: its own address, and the same entry with the
// list of each folder above it, from the folder it is in up to the top (whose
// place is the entry's own address). folder: one of those, for one place alone.
export const placeIn = (folder, entry) => `${folder.href}${entry.slug}/`

export function placesOf(entry) {
  const places = []
  for (let folder = entry.folder; folder; folder = folder.parent) places.push(placeIn(folder, entry))

  return places
}

// Whether an entry of this name, in this folder, would take an address that
// is had already: in a folder it is in, that of a folder in it or of its list
// of every entry, and at the top that of another entry (file: the entry's
// own, which it may keep)
export function clashes(folder, slug, file) {
  for (let each = folder; each; each = each.parent) {
    if (slug === 'all' || each.folders.some(other => other.slug === slug)) return true
    if (!each.parent && each.entries.some(other => other.slug === slug && other.file !== file)) return true
  }

  return false
}

const newestFirst = (a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug)

// Folders by the place their folder.md gives them, then by name
const inOrder = (a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || a.title.localeCompare(b.title)

// One folder, and the folders under it. parent: the folder it is in.
function readFolder(path, parent, options) {
  const { drafts, warn } = options
  const { head } = read(path, 'folder.md')
  const slug     = basename(path)

  const folder = {
    path, slug, parent,
    href:        `/${path}/`,
    title:       head.title || nameOf(slug),
    description: head.description || '',
    order:       /^\d+$/.test(head.order ?? '') ? Number(head.order) : undefined,
  }

  const names = readdirSync(join(CONTENT, path)).filter(name => name.endsWith('.md') && name !== 'folder.md')

  folder.own = names
    .filter(name => drafts || !name.startsWith('_'))
    .map(name => readEntry(folder, name, warn))
    .filter(Boolean)

  folder.folders = foldersIn(path, warn)
    .map(name => readFolder(`${path}/${name}`, folder, options))
    .sort(inOrder)

  folder.entries = [...folder.own, ...folder.folders.flatMap(each => each.entries)].sort(newestFirst)

  return folder
}

// Every folder and every entry. folders: those at the top, each with the
// ones under it. entries: every entry, the newest first. each: every folder, at any depth.
export function readSite({ drafts = false, warn = () => {} } = {}) {
  const top = foldersIn('', warn).filter(name => {
    if (!RESERVED.includes(name)) return true

    warn(`${name}/ is skipped: a folder at the top cannot be called ${name}`)
    return false
  })

  const folders = top.map(name => readFolder(name, null, { drafts, warn }))
    .sort(inOrder)

  // An address is one page: two entries of one name under one folder at the
  // top, or an entry and a folder, cannot share it
  for (const entry of folders.flatMap(folder => folder.entries)) {
    if (clashes(entry.folder, entry.slug, entry.file)) {
      warn(`${entry.file}.md has the address ${entry.href}, which is taken`)
    }
  }

  const each   = []
  const gather = folder => {
    each.push(folder)
    folder.folders.forEach(gather)
  }
  folders.forEach(gather)

  return { folders, each, entries: folders.flatMap(folder => folder.entries).sort(newestFirst) }
}

/*
** About
** Description: content/about.md, the home page
** ---------------------
*/
export function readAbout() {
  const { head, body } = read('about.md')
  const lede = inline(head.lede)

  return {
    title: head.title || '',
    lede,
    description: head.description || plain(lede),
    html: markdown(body, '/'),
  }
}

/*
** Elsewhere
** Description: Your places on other sites, which the menu shows. They are
**              in site.json, as one line: "GitHub https://github.com/you,
**              Mastodon https://example.social/@you". Each part is a name
**              and the address it leads to.
** ---------------------
*/
export function parseElsewhere(text = '', warn = () => {}) {
  return text.split(/,\s+/).map(part => part.trim()).filter(Boolean).flatMap(part => {
    const match = part.match(/^(.+?)\s+((?:https?:\/\/|mailto:)\S+)$/)
    if (!match) warn(`site.json has "${part}" under elsewhere, which is not a name and an address`)

    return match ? [{ label: match[1], url: match[2] }] : []
  })
}

export const readElsewhere = ({ warn } = {}) => parseElsewhere(SITE.elsewhere, warn)

/*
** Colophon
** Description: content/colophon.md: how the site is made, and who and what
**              it leans on. Without the file, or with nothing in it, the
**              site has no such page.
** ---------------------
*/
export function readColophon() {
  const { head, body } = read('colophon.md')
  const lede = inline(head.lede)

  if (!head.title && !body) return null

  return {
    title: head.title || 'Colophon',
    lede,
    description: head.description || plain(lede),
    html: markdown(body, '/'),
  }
}
