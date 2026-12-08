/*
** ---------------------
** Title: content.mjs
** Description: Reads the content folder. What you write comes out as plain
**              data; pages.mjs and templates.mjs turn that data into pages.
**              Also writes a file back, for the admin.
** ---------------------
*/
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import hljs from 'highlight.js/lib/common'
import { marked } from 'marked'

export const ROOT = join(import.meta.dirname, '..')

// Your own writing goes in content/. Until that folder exists, the example is built.
export const CONTENT = existsSync(join(ROOT, 'content')) ? join(ROOT, 'content') : join(ROOT, 'example')

/*
** Helpers
** ---------------------
*/
// Text that is safe to put in a page: the signs HTML reads as its own, written out
export const escape = text => String(text)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')

// The words of a title as they go in an address: "A Title!" becomes a-title
export const slugify = text => text
  .toLowerCase()
  .normalize('NFKD')
  .replace(/[^\w\s-]/g, '')
  .replace(/[\s_-]+/g, '-')
  .replace(/^-|-$/g, '')

// Today as 2026-12-04, by the clock of this machine
export const today = () => {
  const now = new Date()
  const two = number => String(number).padStart(2, '0')

  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

// The address shown for a link: its host, plus the first folder if it has one
export const hostOf = url => {
  const { hostname, pathname } = new URL(url)
  const folder = pathname.split('/').filter(Boolean)[0]

  return hostname.replace(/^www\./, '') + (folder ? `/${folder}` : '')
}

// The words of a piece of HTML: no tags, and the signs as they are typed
export const plain = html => html
  .replace(/<[^>]+>/g, '')
  .replace(/&#39;/g, "'")
  .replace(/&quot;/g, '"')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ')
  .trim()

/*
** Code
** Description: A block of code that names its language, as in ```js, gets
**              its words marked by kind: comment, keyword, string. That
**              happens here, in the build, so the page carries the result
**              and no script. A block that names none, or a language that
**              is not known, stays as it is.
** ---------------------
*/
marked.use({ renderer: {
  code({ text, lang }) {
    const language = (lang || '').split(/\s/)[0]
    const known    = hljs.getLanguage(language)
    const name     = known ? ` class="language-${language}"` : ''
    const words    = known ? hljs.highlight(text, { language }).value : escape(text)

    return `<pre><code${name}>${words}\n</code></pre>\n`
  },
} })

/*
** Notes
** Description: "[^1]" in a text points at a note, and a line further down
**              that starts with "[^1]: " holds it. A note may be named
**              anything: notes are numbered in the order the text points
**              at them, and listed under the text.
** ---------------------
*/
let notes // of the text being read: every note by name, and the ones pointed at so far

marked.use({ extensions: [{
  name: 'note',
  level: 'block',
  start: src => src.match(/^\[\^[^\]\s]+\]:/m)?.index,
  tokenizer(src) {
    // A note runs on over indented lines
    const match = notes && src.match(/^\[\^([^\]\s]+)\]:[ \t]+(.+(?:\n[ \t]+\S.*)*)\n*/)
    if (!match) return

    const token = { type: 'note', raw: match[0], tokens: [] }
    this.lexer.inline(match[2].replace(/\n\s*/g, ' '), token.tokens)
    notes.named[match[1]] = token.tokens

    return token
  },
  renderer: () => '',
}, {
  name: 'noteRef',
  level: 'inline',
  start: src => src.indexOf('[^'),
  tokenizer(src) {
    const match = src.match(/^\[\^([^\]\s]+)\]/)
    if (match && notes?.named[match[1]]) return { type: 'noteRef', raw: match[0], name: match[1] }
  },
  renderer({ name }) {
    const again  = notes.order.includes(name)
    const number = again ? notes.order.indexOf(name) + 1 : notes.order.push(name)

    // Its place is taken before its text is made: the text may point at a note of its own
    if (!again) notes.html[number - 1] = this.parser.parseInline(notes.named[name])

    // The first pointer at a note is where the note's way back leads
    const id = again ? '' : ` id="note-${number}-ref"`

    return `<sup class="note_ref"><a href="#note-${number}"${id}>${number}</a></sup>`
  },
}] })

// How large a picture is, as [width, height], read from the first bytes of
// its file. Knows PNG, GIF, WebP and JPEG; anything else has no size here.
function pictureSize(file) {
  if (!existsSync(file)) return

  const data = readFileSync(file)
  const sign = data.toString('latin1', 0, 16)

  if (sign.startsWith('\x89PNG')) return [data.readUInt32BE(16), data.readUInt32BE(20)]
  if (sign.startsWith('GIF8'))    return [data.readUInt16LE(6), data.readUInt16LE(8)]

  // WebP comes in three kinds, each with the size in another place
  if (sign.endsWith('WEBPVP8 ')) return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff]
  if (sign.endsWith('WEBPVP8L')) {
    const bits = data.readUInt32LE(21)
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]
  }

  if (sign.endsWith('WEBPVP8X')) return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1]

  // JPEG is a row of segments: the first one that starts a frame holds the size
  if (sign.startsWith('\xff\xd8')) {
    const startsFrame = kind => kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind)

    for (let at = 2; data[at] === 0xff && at + 9 < data.length; at += 2 + data.readUInt16BE(at + 2)) {
      if (startsFrame(data[at + 1])) return [data.readUInt16BE(at + 7), data.readUInt16BE(at + 5)]
    }
  }
}

// Markdown to HTML. A picture named by its file alone is looked for next to the text.
// A picture named by file gets its folder in front. Every picture is fetched
// only when it comes near the screen: a list page on a phone carries its
// first entry without showing it, and should not fetch that entry's pictures.
// A picture among your own files says how large it is, so the page keeps
// room for it and the text under it does not jump when it arrives.
// A heading gets an id made of its words, so a link can lead to it: a second
// heading with the same words gets a number.
export function markdown(text, base) {
  const ids = Object.create(null) // no words of its own, so a heading may be called "Constructor"

  notes = { named: Object.create(null), order: [], html: [] }

  // Reading the text also gathers its notes. They are listed under it, each
  // with a way back to where the text points at it.
  const words = marked.parse(text).trim()
  const list  = notes.html.map((note, index) => {
    const number = index + 1
    const back   = `<a class="note_back" href="#note-${number}-ref" aria-label="Back to the text">↩\uFE0E</a>`

    return `<li id="note-${number}">${note} ${back}</li>`
  })

  const html = list.length ? `${words}\n<ol class="notes">\n${list.join('\n')}\n</ol>` : words

  notes = null

  return html
    .replace(/(<img[^>]*\ssrc=")(?![a-z]+:|\/)/g, `$1${base}`)
    .replace(/<img (?![^>]*\sloading=)/g, '<img loading="lazy" ')
    .replace(/<img (?![^>]*\swidth=)[^>]*?\ssrc="\/([^"]+)"/g, (picture, path) => {
      // A name that cannot be read as an address has no size
      let size
      try { size = pictureSize(join(CONTENT, decodeURI(path))) } catch {}

      return size ? `${picture} width="${size[0]}" height="${size[1]}"` : picture
    })
    .replace(/<h([2-4])>(.*?)<\/h\1>/g, (heading, level, words) => {
      const id    = slugify(plain(words))
      const count = ids[id] = (ids[id] || 0) + 1

      return id ? `<h${level} id="${id}${count > 1 ? `-${count}` : ''}">${words}</h${level}>` : heading
    })
}

export const inline = text => marked.parseInline(text || '')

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

  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, `${lines.length ? `---\n${lines.join('\n')}\n---\n\n` : ''}${text}\n`)
}

/*
** Notebook
** Description: content/notebook/2026-12-04-a-title.md. The name gives the
**              date and the address, the header a title and a lede. The
**              text is Markdown: a quote, a link or a picture goes in it.
**              A name that starts with _ is a draft.
** ---------------------
*/
export function readNotebook({ drafts = false, warn = () => {} } = {}) {
  const entries = []

  for (const name of files('notebook')) {
    const where = `notebook/${name}`
    const match = name.match(/^(_?)(\d{4}-\d{2}-\d{2})-(.+)\.md$/)

    if (!match) {
      warn(`${where} is skipped: name it like 2026-12-04-a-title.md`)
      continue
    }

    const [, draft, date, slug] = match
    if (draft && !drafts) continue

    if (Number.isNaN(Date.parse(date))) {
      warn(`${where} is skipped: ${date} is not a date`)
      continue
    }

    if (entries.some(entry => entry.slug === slug)) {
      warn(`${where} shares the address /notebook/${slug}/ with another entry`)
    }

    if (slug === 'all') {
      warn(`${where} has the address /notebook/all/, which a long list uses for the page with every entry`)
    }

    const { head, body } = read('notebook', name)
    const lede = inline(head.lede)

    if (!head.title) warn(`${where} has no title`)

    entries.push({
      slug, date, draft: Boolean(draft), file: name.slice(0, -3),
      title: head.title || 'Untitled', lede, sub: plain(lede), html: markdown(body, '/notebook/'),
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
    const bookmark = line.match(/^[-*]\s+\[(.+?)\]\((\S+)\)\s*(.*)$/)

    if (heading) {
      folders.push({ id: slugify(heading[1]), title: heading[1].trim(), links: [] })
      link = null
    } else if (bookmark && folders.length) {
      let host = bookmark[2]
      try {
        host = hostOf(bookmark[2])
      } catch {
        warn(`bookmarks.md: "${bookmark[1]}" has an address that is not a full address`)
      }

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
