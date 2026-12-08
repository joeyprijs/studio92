/*
** ---------------------
** Title: content.mjs
** Description: Reads the content folder. What you write comes out as plain
**              data; pages.mjs and templates.mjs turn that data into pages.
**              Also writes a file back, for the admin.
** ---------------------
*/
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { inline, markdown } from './markdown.mjs'
import { CONTENT, dotted } from './site.mjs'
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
**              A name that starts with _ is a draft.
** ---------------------
*/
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

    if (!head.title) warn(`${where} has no title`)

    entries.push({
      slug, date, draft: Boolean(draft), file: name.slice(0, -3),
      title: head.title || 'Untitled', lede, sub: plain(lede), html: markdown(body, '/writing/'),
    })
  }

  return entries.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug))
}

/*
** Work
** Description: content/work/01-a-project.md. The number sets the order
**              and is left out of the address.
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

    if (!head.title) warn(`${where} has no title`)

    projects.push({
      slug, order: Number(number ?? Infinity), draft: Boolean(draft), file: name.slice(0, -3),
      title: head.title || slug, lede, sub: plain(lede), html: markdown(body, '/work/'),
    })
  }

  // By number, so 10 comes after 2 and a draft keeps its place. A file without a number comes last.
  return projects.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug))
}

/*
** Bookmarks and music
** Description: Two sections that are kept the same way, each in one file:
**              content/bookmarks.md and content/music.md. A "## Heading"
**              starts a folder. A "- [Title](address)" line is a link,
**              and the lines under it are its note.
** ---------------------
*/
// The sections that are links in folders. Each has the file that carries its name.
export const LINK_SECTIONS = ['bookmarks', 'music']

// Works on any text, so the admin can find a link's lines in the file.
// file: the name of the file the text is from, for what is said about it.
export function parseLinks(text, warn = () => {}, file = 'bookmarks.md') {
  const folders = []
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

      link = { title: item[1], url: item[2], host, note: item[3], from: index, to: index }
      folders.at(-1).links.push(link)
    } else if (item) {
      warn(`${file}: "${item[1]}" comes before the first ## folder and is skipped`)
    } else if (line.trim() && link) {
      link.note += (link.note ? ' ' : '') + line.trim()
      link.to    = index
    }
  })

  return folders
}

export function readLinks(section, { warn } = {}) {
  const file = `${section}.md`
  return parseLinks(read(file).body, warn, file)
}

// How many links there are in all the folders together
export const linkCount = folders => folders.reduce((sum, folder) => sum + folder.links.length, 0)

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
