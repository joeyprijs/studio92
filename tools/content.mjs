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
// The texts in a folder of content/, by name
export function files(folder) {
  const path = join(CONTENT, folder)
  return existsSync(path) ? readdirSync(path).filter(name => name.endsWith('.md')).sort() : []
}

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
  const header = lines.length || text.startsWith('---') ? `---\n${lines.join('\n')}\n---\n\n` : ''

  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, `${header}${text}\n`)
}

// A text can have a design of its own: a stylesheet beside it, with its name.
// 2026-12-04-a-title.css goes with 2026-12-04-a-title.md. None reads as empty.
export const readStyle = (folder, stem) => read(folder, `${stem}.css`).body

// A text and its stylesheet are kept as one: the admin saves, moves and
// removes them together. stem: the name of the two files. was: the name
// they had, when the text is given another.
export function saveText(folder, stem, { head, body, style }, was = stem) {
  const file = (name, kind) => join(CONTENT, folder, `${name}.${kind}`)

  // A new name moves the file first, and then it is written. Writing the new
  // one and removing the old would remove both on a disk that does not tell
  // capitals apart, where two names can be one file.
  if (was !== stem) renameSync(file(was, 'md'), file(stem, 'md'))
  write([folder, `${stem}.md`], head, body)

  // The stylesheet is gone when there is nothing in it
  rmSync(file(was, 'css'), { force: true })
  if (style.trim()) write([folder, `${stem}.css`], {}, style)
}

export function removeText(folder, stem) {
  for (const kind of ['md', 'css']) rmSync(join(CONTENT, folder, `${stem}.${kind}`), { force: true })
}

// The day the content last changed: that of its newest file. A draft counts
// only where drafts are shown, so a draft never changes the published site.
export function lastChange({ drafts = false } = {}) {
  const times = readdirSync(CONTENT, { recursive: true })
    .filter(name => !dotted(name) && (drafts || !basename(name).startsWith('_')))
    .map(name => statSync(join(CONTENT, name)))
    .filter(file => file.isFile())
    .map(file => file.mtimeMs)

  return isoDay(new Date(Math.max(...times)))
}

/*
** Writing
** Description: content/writing/2026-12-04-a-title.md. The name gives the
**              date and the address, the header a title and a lede. The
**              text is Markdown: a quote, a link or a picture goes in it.
**              A name that starts with _ is a draft. A stylesheet of the
**              same name beside it is the entry's own design: its page
**              gets the whole window (see render() in templates.mjs).
**              An entry can be in a category, named in its header
**              (category: notes), as the favorites are of a kind, and so
**              can a project. Which categories there are is said in
**              site.json under "writing" and under "work". One in a
**              category has its address under it: /writing/notes/a-title/.
**              Its file stays where it is.
** ---------------------
*/
// The categories of the writing and of the work, by the name in their address
export const CATEGORIES = {
  writing: Object.keys(SITE.writing ?? {}),
  work:    Object.keys(SITE.work ?? {}),
}

// How many each category of a section holds (items: its entries or projects), for the menu and the choices
export const categoryCounts = (section, items) => Object.fromEntries(
  CATEGORIES[section].map(id => [id, items.filter(item => item.category === id).length]),
)

// Where an entry or a project is on the site: in its category, if it has one
export const itemHref = (section, { slug, category }) => (
  `/${section}/${category ? `${category}/` : ''}${slug}/`
)
export const entryHref = entry => itemHref('writing', entry)

// The category a file names in its header, if site.json has it. An address of
// one without a category may not be that of a category: there its list is.
function categoryOf(section, head, slug, where, warn) {
  const category = CATEGORIES[section].includes(head.category) ? head.category : ''

  if (head.category && !category) warn(`${where} names a category site.json lacks: ${head.category}`)

  if (!category && CATEGORIES[section].includes(slug)) {
    warn(`${where} has the address /${section}/${slug}/, which is the category of that name`)
  }

  return category
}

export function readEntries({ drafts = false, warn = () => {} } = {}) {
  const entries = []

  // The section was called the notebook once, and its folder with it
  if (existsSync(join(CONTENT, 'notebook')) && !existsSync(join(CONTENT, 'writing'))) {
    warn('notebook/ is not read any more: the section is called writing now. Rename the folder to writing/')
  }

  for (const name of files('writing')) {
    const where = `writing/${name}`
    const match = name.match(/^(_?)(\d{4}-\d{2}-\d{2})-(.+)\.md$/)

    if (!match) {
      warn(`${where} is skipped: name it like 2026-12-04-a-title.md`)
      continue
    }

    const [, draft, date, slug] = match
    if (draft && !drafts) continue

    if (!isDay(date)) {
      warn(`${where} is skipped: ${date} is not a date`)
      continue
    }

    if (entries.some(entry => entry.slug === slug)) {
      warn(`${where} shares the address /writing/${slug}/ with another entry`)
    }

    if (slug === 'all') {
      warn(`${where} has the address /writing/all/, which a long list uses for the page with every entry`)
    }

    const { head, body } = read('writing', name)
    const lede = inline(head.lede)
    const category = categoryOf('writing', head, slug, where, warn)

    if (!head.title) warn(`${where} has no title`)

    entries.push({
      slug, date, draft: Boolean(draft), file: name.slice(0, -3), category,
      href: entryHref({ slug, category }),
      title: head.title || 'Untitled', lede, sub: plain(lede), html: markdown(body, '/writing/'),
      style: readStyle('writing', name.slice(0, -3)),
    })
  }

  return entries.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug))
}

/*
** Work
** Description: content/work/01-a-project.md. The number sets the order
**              and is left out of the address. A date in the header is
**              the day it was published: it stands above its title, and
**              its week is the bright one of the ribbon on its page.
**              A project can have a design of its own, as an entry can,
**              and be in a category (see Writing). A url in the header is
**              where it can be had, as a favorite's: its page ends with the
**              button to it.
** ---------------------
*/
export function readWork({ drafts = false, warn = () => {} } = {}) {
  const projects = []

  for (const name of files('work')) {
    const where = `work/${name}`
    const [, draft, number, slug] = name.match(/^(_?)(?:(\d+)-)?(.+)\.md$/)
    if (draft && !drafts) continue

    if (projects.some(project => project.slug === slug)) {
      warn(`${where} shares the address /work/${slug}/ with another project`)
    }

    if (slug === 'all') {
      warn(`${where} has the address /work/all/, which a long list uses for the page with every project`)
    }

    const { head, body } = read('work', name)
    const lede = inline(head.lede)
    const date = isDay(head.date ?? '') ? head.date : ''
    const category = categoryOf('work', head, slug, where, warn)

    if (!head.title) warn(`${where} has no title`)
    if (head.date && !date) warn(`${where} has a date that is not a day of the calendar, so it is left out`)

    projects.push({
      slug, order: Number(number ?? Infinity), draft: Boolean(draft), file: name.slice(0, -3), category,
      href: itemHref('work', { slug, category }), url: head.url || '', host: head.url ? hostOf(head.url) : '',
      title: head.title || slug, lede, sub: plain(lede), html: markdown(body, '/work/'), date,
      style: readStyle('work', name.slice(0, -3)),
    })
  }

  // By number, so 10 comes after 2 and a draft keeps its place. A file without a number comes last.
  return projects.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug))
}

/*
** Favorites
** Description: The kinds of favorites, the links and the music and any
**              you add, are kept the same way, each in one file in
**              content/favorites/: its name, as links.md and music.md. Which
**              kinds there are, in what order, is said in site.json
**              under "favorites": a name for each. A "## Heading"
**              starts a folder. A "- [Title](address)" line is a link,
**              and the lines under it are its note: what it is. A line
**              among them that starts with > is part of your own remark
**              on it: why it is here. A > with nothing after it starts a
**              new paragraph of the remark.
**              The day a link was added may stand after its address, as
**              2026-12-04. The lists show the newest link first.
**              A link can have a picture, the cover of a record or the
**              still of a video: a file named after the link's address,
**              in the folder named after its kind. The admin fetches
**              one when a link is saved.
**              Every link has a page of its own, at an address made of
**              its title, under its kind: /favorites/music/teardrop/.
** ---------------------
*/
// The sections that are links in folders: the kinds of favorites. Each has
// the file that carries its name.
export const LINK_SECTIONS = Object.keys(SITE.favorites ?? {})

// Where a kind is, on the site and in content/: /favorites/music/ and content/favorites/music.md
export const kindHref   = id => `/favorites/${id}/`
export const kindFolder = id => join(CONTENT, 'favorites', id)

// Works on any text, so the admin can find a link's lines in the file.
// file: the name of the file the text is from, for what is said about it.
export function parseLinks(text, warn = () => {}, file = 'links.md') {
  const folders = []
  const taken   = new Set() // the addresses the links before this one have
  let link

  text.split('\n').forEach((line, index) => {
    const heading = line.match(/^##\s+(.+)$/)
    const item    = line.match(/^[-*]\s+\[(.+?)\]\((\S+)\)\s*(.*)$/)

    if (heading) {
      folders.push({ id: slugify(heading[1]), title: heading[1].trim(), links: [] })
      link = null
    } else if (item && folders.length) {
      let host = item[2]
      try {
        host = hostOf(item[2])
      } catch {
        warn(`${file}: "${item[1]}" has an address that is not a full address`)
      }

      // A second link with the same title gets a number in its address
      const base = slugify(item[1]) || 'link'
      let slug   = base
      for (let number = 2; taken.has(slug); number++) slug = `${base}-${number}`
      taken.add(slug)

      if (slug === 'all') {
        warn(`${file}: "${item[1]}" has the address a long list uses for the page with every link`)
      }

      // The day it was added may come first in what follows the address
      const [, date = '', note] = item[3].match(/^(?:(\d{4}-\d{2}-\d{2})(?:\s+|$))?(.*)$/)

      if (date && !isDay(date)) {
        warn(`${file}: "${item[1]}" has a date that is not a day of the calendar`)
      }

      link = {
        title: item[1], url: item[2], host, slug, date: isDay(date) ? date : '',
        note, remark: '', from: index, to: index,
      }
      folders.at(-1).links.push(link)
    } else if (item) {
      warn(`${file}: "${item[1]}" comes before the first ## folder and is skipped`)
    } else if (line.trim() && link) {
      const remark = line.trim().match(/^>\s*(.*)$/)

      if (!remark) link.note += (link.note ? ' ' : '') + line.trim()
      else if (!remark[1]) link.remark += '\n\n'
      else link.remark += (link.remark && !link.remark.endsWith('\n') ? ' ' : '') + remark[1]

      link.to = index
    }
  })

  for (const folder of folders) {
    for (const each of folder.links) each.remark = each.remark.trim()
  }

  return folders
}

// The picture kept for a link, if there is one: content/favorites/music/kind-of-blue.jpg
// for the link at /favorites/music/kind-of-blue/. Where it is on the site, and how large.
export const COVER_KINDS = ['jpg', 'png', 'webp']

export function coverOf(section, slug) {
  const kind = COVER_KINDS.find(each => existsSync(join(kindFolder(section), `${slug}.${each}`)))
  const size = kind && pictureSize(join(kindFolder(section), `${slug}.${kind}`))

  return size && { src: `${kindHref(section)}${slug}.${kind}`, width: size[0], height: size[1] }
}

export function readLinks(section, { warn } = {}) {
  const file    = `${section}.md`
  const folders = parseLinks(read('favorites', file).body, warn, file)

  for (const folder of folders) {
    for (const link of folder.links) link.cover = coverOf(section, link.slug)
  }

  return folders
}

// How many links there are in all the folders together
export const linkCount = folders => folders.reduce((sum, folder) => sum + folder.links.length, 0)

// Every link of every folder in one row, in the order of the file. Each
// knows its folder, and its place there (index).
export const everyLink = folders => folders.flatMap(folder => (
  folder.links.map((link, index) => ({ ...link, folder, index }))
))

// Every link as a list shows them: the newest first, by the day each was
// added. Links of one day keep the order of the file. So do the links
// without a day, which come last.
export const linksByDate = folders => everyLink(folders).sort((a, b) => b.date.localeCompare(a.date))

/*
** About
** Description: content/about.md, the home page
** ---------------------
*/
// "GitHub https://github.com/you, Mastodon https://example.social/@you":
// each part is a name and the address it leads to
function parseElsewhere(text = '', warn = () => {}) {
  return text.split(/,\s+/).map(part => part.trim()).filter(Boolean).flatMap(part => {
    const match = part.match(/^(.+?)\s+((?:https?:\/\/|mailto:)\S+)$/)
    if (!match) warn(`about.md has "${part}" under elsewhere, which is not a name and an address`)

    return match ? [{ label: match[1], url: match[2] }] : []
  })
}

export function readAbout({ warn } = {}) {
  const { head, body } = read('about.md')
  const lede = inline(head.lede)

  return {
    title: head.title || '',
    lede,
    description: head.description || plain(lede),
    elsewhere: parseElsewhere(head.elsewhere, warn),
    html: markdown(body, '/'),
  }
}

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
