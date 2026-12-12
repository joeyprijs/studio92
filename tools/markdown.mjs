/*
** ---------------------
** Title: markdown.mjs
** Description: Markdown to HTML, with what this site adds to it: code
**              marked up by its language, notes under a text, headings a
**              link can lead to, and pictures that say how large they are.
** ---------------------
*/
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import hljs from 'highlight.js/lib/common'
import { marked } from 'marked'
import { CONTENT } from './site.mjs'
import { curly, escape, plain, slugify } from './text.mjs'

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

/*
** Pictures
** ---------------------
*/
// How large a picture is, as [width, height], read from the first bytes of
// its file. Knows PNG, GIF, WebP and JPEG; anything else has no size here.
export function pictureSize(file) {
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

/*
** Markdown
** ---------------------
*/
// How wide the text is at most, in pixels: 33em of 17px (prose.css)
const COLUMN = 561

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
    const back   = `<a class="note_back" href="#note-${number}-ref" aria-label="Back to the text">↩︎</a>`

    return `<li id="note-${number}">${note} ${back}</li>`
  })

  const html = list.length ? `${words}\n<ol class="notes">\n${list.join('\n')}\n</ol>` : words

  notes = null

  return curly(html)
    .replace(/(<img[^>]*\ssrc=")(?![a-z]+:|\/)/g, `$1${base}`)
    .replace(/<img (?![^>]*\sloading=)/g, '<img loading="lazy" ')
    .replace(/<img (?![^>]*\swidth=)[^>]*?\ssrc="\/([^"]+)"/g, (picture, path) => {
      // A name that cannot be read as an address has no size
      let size
      try { size = pictureSize(join(CONTENT, decodeURI(path))) } catch {}

      return size ? `${picture} width="${size[0]}" height="${size[1]}"` : picture
    })
    // A picture larger than the text can show it leads to its own file, at its own
    // size: application.js opens it over the page. One that is a link already stays one.
    .replace(/(?<!<a [^>]*>)<img [^>]*\swidth="(\d+)"[^>]*>/g, (picture, width) => {
      const src = picture.match(/\ssrc="([^"]+)"/)[1]

      return Number(width) > COLUMN ? `<a class="zoom" href="${src}">${picture}</a>` : picture
    })
    .replace(/<h([2-4])>(.*?)<\/h\1>/g, (heading, level, words) => {
      const id    = slugify(plain(words))
      const count = ids[id] = (ids[id] || 0) + 1

      return id ? `<h${level} id="${id}${count > 1 ? `-${count}` : ''}">${words}</h${level}>` : heading
    })
}

// One line of Markdown, as in a lede or the note of a bookmark: no paragraph around it
export const inline = text => curly(marked.parseInline(text || ''))
