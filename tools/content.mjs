/*
** ---------------------
** Title: content.mjs
** Description: Reads the content folder. What you write comes out as plain
**              data; templates.mjs turns that data into pages.
**              Also writes a file back, for the admin.
** ---------------------
*/
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { marked } from 'marked'

export const ROOT = join(import.meta.dirname, '..')

// Your own writing goes in content/. Until that folder exists, the example is built.
export const CONTENT = existsSync(join(ROOT, 'content')) ? join(ROOT, 'content') : join(ROOT, 'example')

/*
** Helpers
** ---------------------
*/
export const escape = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const slugify = text => text.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-')

// The address shown for a link: its host, plus the first folder if it has one
export const hostOf = url => {
  const { hostname, pathname } = new URL(url)
  const folder = pathname.split('/').filter(Boolean)[0]

  return hostname.replace(/^www\./, '') + (folder ? `/${folder}` : '')
}

const plain = html => html.replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

const shorten = (text, length = 80) => (text.length <= length ? text : `${text.slice(0, text.lastIndexOf(' ', length))}…`)

// Markdown to HTML. A picture named by its file alone is looked for next to the text.
const markdown = (text, base) => marked.parse(text).trim().replace(/(<img[^>]*\ssrc=")(?![a-z]+:|\/)/g, `$1${base}`)

export const inline = text => marked.parseInline(text || '')

// A text without its Markdown, for places that only list it
export const unmarked = text => plain(inline(text))

export const files = folder => (existsSync(join(CONTENT, folder)) ? readdirSync(join(CONTENT, folder)).filter(name => name.endsWith('.md')).sort() : [])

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
  const file  = join(CONTENT, ...path)
  const lines = Object.entries(head).map(([key, value]) => `${key}: ${String(value).replace(/\s*\n\s*/g, ' ').trim()}`.trimEnd())
  const text  = body.replace(/\r\n/g, '\n').trim()

  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, `${lines.length ? `---\n${lines.join('\n')}\n---\n\n` : ''}${text}\n`)
}

/*
** Notebook
** Description: content/notebook/2026-12-04-a-title.md. The name gives the
**              date and the address. The header decides the kind: url makes
**              a link, by makes a quote, image makes a photo, else it is text.
**              A name that starts with _ is a draft.
** ---------------------
*/
export function readNotebook({ drafts = false, warn = () => {} } = {}) {
  const entries = []

  for (const name of files('notebook')) {
    const match = name.match(/^(_?)(\d{4}-\d{2}-\d{2})-(.+)\.md$/)

    if (!match) {
      warn(`notebook/${name} is skipped: name it like 2026-12-04-a-title.md`)
      continue
    }

    const [, draft, date, slug] = match
    if (draft && !drafts) continue

    if (entries.some(entry => entry.slug === slug)) warn(`notebook/${name} shares the address /notebook/${slug}/ with another entry`)

    // The line being there is enough: a quote can have an empty "by:"
    const { head, body } = read('notebook', name)
    const kind  = head.kind || ('url' in head ? 'link' : 'by' in head ? 'quote' : 'image' in head ? 'photo' : 'text')
    const entry = { slug, date, kind, draft: Boolean(draft), file: name.slice(0, -3) }

    if (kind === 'text') {
      if (!head.title) warn(`notebook/${name} has no title`)

      Object.assign(entry, { title: head.title || 'Untitled', lede: inline(head.lede), html: markdown(body, '/notebook/') })
      entry.sub = plain(entry.lede)
    }

    if (kind === 'quote') {
      Object.assign(entry, { html: markdown(body, '/notebook/'), by: head.by || '', source: head.source || '' })
      entry.title = shorten(plain(entry.html))
      entry.sub   = entry.by
    }

    if (kind === 'link') {
      if (!head.url) warn(`notebook/${name} is a link without a url`)

      const url = head.url || '#'
      Object.assign(entry, { url, host: head.url ? hostOf(url) : '', html: markdown(body, '/notebook/') })
      entry.title = head.title || entry.host
      entry.sub   = entry.host
    }

    if (kind === 'photo') {
      if (!head.image) warn(`notebook/${name} is a photo without an image`)

      Object.assign(entry, { title: head.title || 'Photo', caption: inline(body), image: head.image ? `/notebook/${head.image}` : '' })
      entry.alt = head.alt || entry.title
      entry.sub = plain(entry.caption)
    }

    entries.push(entry)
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
    const [, draft, slug] = name.match(/^(_?)(?:\d+-)?(.+)\.md$/)
    if (draft && !drafts) continue

    const { head, body } = read('work', name)
    if (!head.title) warn(`work/${name} has no title`)

    const project = { slug, draft: Boolean(draft), file: name.slice(0, -3), title: head.title || slug, lede: inline(head.lede), html: markdown(body, '/work/') }
    project.sub = plain(project.lede)

    projects.push(project)
  }

  return projects
}

/*
** Bookmarks
** Description: content/bookmarks.md, one file. A "## Heading" starts a
**              folder. A "- [Title](address)" line is a bookmark, and the
**              lines under it are its note.
** ---------------------
*/
// Works on any text, so the admin can find a bookmark's lines in the file
export function parseBookmarks(text, warn = () => {}) {
  const folders = []
  let link

  text.split('\n').forEach((line, index) => {
    const heading  = line.match(/^##\s+(.+)$/)
    const bookmark = line.match(/^[-*]\s+\[(.+?)\]\((\S+?)\)\s*(.*)$/)

    if (heading) {
      folders.push({ id: slugify(heading[1]), title: heading[1].trim(), links: [] })
      link = null
    } else if (bookmark && folders.length) {
      let host = bookmark[2]
      try { host = hostOf(bookmark[2]) } catch { warn(`bookmarks.md: "${bookmark[1]}" has an address that is not a full address`) }

      link = { title: bookmark[1], url: bookmark[2], host, note: bookmark[3], from: index, to: index }
      folders.at(-1).links.push(link)
    } else if (bookmark) {
      warn(`bookmarks.md: "${bookmark[1]}" comes before the first ## folder and is skipped`)
    } else if (line.trim() && link) {
      link.note += (link.note ? ' ' : '') + line.trim()
      link.to    = index
    }
  })

  return folders
}

export const readBookmarks = ({ warn } = {}) => parseBookmarks(read('bookmarks.md').body, warn)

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
    if (!match) warn(`Warning: about.md has "${part}" under elsewhere, which is not a name and an address`)

    return match ? [{ label: match[1], url: match[2] }] : []
  })
}

export function readAbout({ warn } = {}) {
  const { head, body } = read('about.md')
  const lede = inline(head.lede)

  return { title: head.title || '', lede, description: head.description || plain(lede), elsewhere: parseElsewhere(head.elsewhere, warn), html: markdown(body, '/') }
}
