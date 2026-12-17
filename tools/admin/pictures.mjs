/*
** ---------------------
** Title: pictures.mjs
** Description: A picture is saved next to the text it belongs to. House,
**              the editor, sends a form with the file in it. The editor
**              shows it from content/ (shown), so a picture in a text that
**              is not saved yet can be seen too.
** ---------------------
*/
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, extname, join, resolve, sep } from 'node:path'
import { readSite } from '../content.mjs'
import { CONTENT } from '../site.mjs'
import { slugify } from '../text.mjs'
import { PLAIN, page } from './layout.mjs'


const TYPES = {
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png':  'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif':  'image/gif',
  '.svg':  'image/svg+xml',
}

// The editor says which folder the text is in: home for the two pages at the top
export function upload(url, given, bytes) {
  const asked  = url.searchParams.get('folder')
  const known  = asked === 'home' || readSite({ drafts: true }).each.some(each => each.path === asked)
  const folder = join(CONTENT, asked === 'home' ? '' : asked)
  const type   = extname(basename(given || '')).toLowerCase()

  if (!known) return page(400, 'That folder does not exist (any more).', PLAIN)
  if (!TYPES[type]) return page(415, 'Only pictures can be added: jpg, png, webp, avif, gif or svg.', PLAIN)

  // A second picture with the same name gets a number
  const stem = slugify(basename(given).slice(0, -type.length)) || 'picture'
  let name   = `${stem}${type}`
  for (let number = 2; existsSync(join(folder, name)); number++) name = `${stem}-${number}${type}`

  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, name), bytes)

  // What House asks for, to put the picture in the text
  const added = { fileName: name, fileUrl: name, mimetype: TYPES[type] }

  return page(200, JSON.stringify(added), 'application/json')
}

// A picture in content/, as the editor asks for it at /admin/content/ and
// its path there. Pictures alone, and nothing outside content/.
export function shown(path) {
  const file = resolve(CONTENT, decodeURIComponent(path))
  const type = TYPES[extname(file).toLowerCase()]
  const kept = file.startsWith(`${CONTENT}${sep}`) && existsSync(file) && statSync(file).isFile()

  return type && kept ? page(200, readFileSync(file), type) : page(404, 'Not found', PLAIN)
}

// The parts of a form that carries a file: its text fields, and the file.
// Each part lies between two marks: some lines about it, an empty line, and
// then what was sent.
export function multipart(bytes, type) {
  const found = /boundary=(?:"([^"]+)"|([^;]+))/.exec(type || '')
  const parts = { fields: {}, file: null }
  if (!found) return parts

  const mark = Buffer.from(`--${found[1] || found[2]}`)
  let at     = bytes.indexOf(mark)
  let next   = bytes.indexOf(mark, at + mark.length)

  while (next !== -1) {
    const part  = bytes.subarray(at + mark.length + 2, next - 2)
    const split = part.indexOf('\r\n\r\n')
    const head  = part.subarray(0, split).toString('utf8')
    const sent  = part.subarray(split + 4)
    const file  = /filename="([^"]*)"/.exec(head)

    if (file) parts.file = { name: file[1], bytes: sent }
    else parts.fields[/name="([^"]*)"/.exec(head)?.[1]] = sent.toString('utf8')

    at   = next
    next = bytes.indexOf(mark, at + mark.length)
  }

  return parts
}
