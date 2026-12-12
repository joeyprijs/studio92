/*
** ---------------------
** Title: links-file.mjs
** Description: The file of a kind of favorites, as
**              content/favorites/links.md, as lines of text. Every change
**              touches only the lines of the link it is about, so the
**              rest of the file stays as you wrote it.
** ---------------------
*/
import { existsSync, readFileSync } from 'node:fs'
import { kindFolder } from '../content.mjs'
import { slugify } from '../text.mjs'

const HEADING = /^##\s+/ // a line that starts a folder

// section: a kind of favorites, as links or music. Its file carries its name.
export const linksFile = section => `${kindFolder(section)}.md`

export function linksText(section) {
  const file = linksFile(section)
  return existsSync(file) ? readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : ''
}

// A link as it is written in the file: its title and address, and the day
// it was added if it has one. Then its note on one line, then your remark
// on it behind a >. A paragraph of the remark is one line, and a > on its
// own stands between two of them.
const oneLine = text => text.replace(/\s*\n\s*/g, ' ').trim()

const remarkLines = (remark = '') => remark
  .replace(/\r\n/g, '\n')
  .split(/\n\s*\n/)
  .map(oneLine)
  .filter(Boolean)
  .flatMap((paragraph, index) => [...(index ? ['  >'] : []), `  > ${paragraph}`])

const linkLines = ({ title, url, date, note, remark }) => {
  const address = url.replace(/\(/g, '%28').replace(/\)/g, '%29')
  const first   = `- [${title.replace(/[[\]]/g, '')}](${address})${date ? ` ${date}` : ''}`

  return [first, ...(note ? [`  ${oneLine(note)}`] : []), ...remarkLines(remark)]
}

// Adds a link at the end of its folder
export function addLink(text, { folder, ...link }) {
  const lines  = text.trimEnd().split('\n')
  const wanted = slugify(folder)
  const start  = lines.findIndex(line => HEADING.test(line) && slugify(line.replace(HEADING, '')) === wanted)

  // A folder that is not there yet is started at the end
  if (start === -1) {
    return `${[...lines, '', `## ${folder}`, '', ...linkLines(link)].join('\n').trim()}\n`
  }

  let end = lines.findIndex((line, index) => index > start && HEADING.test(line))
  if (end === -1) end = lines.length
  while (end > start + 1 && !lines[end - 1].trim()) end--

  lines.splice(end, 0, ...(end === start + 1 ? [''] : []), ...linkLines(link))
  return `${lines.join('\n')}\n`
}

// Puts other lines in the place of a link's own, or none: then it is gone.
// link.from and link.to are its first and last line (see parseLinks).
export function replaceLink(text, link, changed) {
  const lines = text.split('\n')
  lines.splice(link.from, link.to - link.from + 1, ...(changed ? linkLines(changed) : []))
  return `${lines.join('\n').trimEnd()}\n`
}
