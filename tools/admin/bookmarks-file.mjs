/*
** ---------------------
** Title: bookmarks-file.mjs
** Description: content/bookmarks.md as lines of text. Every change touches
**              only the lines of the bookmark it is about, so the rest of
**              the file stays as you wrote it.
** ---------------------
*/
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CONTENT } from '../site.mjs'
import { slugify } from '../text.mjs'

const HEADING = /^##\s+/ // a line that starts a folder

export const bookmarksFile = () => join(CONTENT, 'bookmarks.md')

export function bookmarksText() {
  const file = bookmarksFile()
  return existsSync(file) ? readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : ''
}

// A bookmark as it is written in the file: its title and address, then its note
const bookmarkLines = ({ title, url, note }) => [
  `- [${title.replace(/[[\]]/g, '')}](${url.replace(/\(/g, '%28').replace(/\)/g, '%29')})`,
  ...(note ? [`  ${note.replace(/\s*\n\s*/g, ' ')}`] : []),
]

// Adds a bookmark at the end of its folder
export function addBookmark(text, { folder, ...bookmark }) {
  const lines  = text.trimEnd().split('\n')
  const wanted = slugify(folder)
  const start  = lines.findIndex(line => HEADING.test(line) && slugify(line.replace(HEADING, '')) === wanted)

  // A folder that is not there yet is started at the end
  if (start === -1) {
    return `${[...lines, '', `## ${folder}`, '', ...bookmarkLines(bookmark)].join('\n').trim()}\n`
  }

  let end = lines.findIndex((line, index) => index > start && HEADING.test(line))
  if (end === -1) end = lines.length
  while (end > start + 1 && !lines[end - 1].trim()) end--

  lines.splice(end, 0, ...(end === start + 1 ? [''] : []), ...bookmarkLines(bookmark))
  return `${lines.join('\n')}\n`
}

// Puts other lines in the place of a bookmark's own, or none: then it is gone.
// link.from and link.to are its first and last line (see parseBookmarks).
export function replaceBookmark(text, link, bookmark) {
  const lines = text.split('\n')
  lines.splice(link.from, link.to - link.from + 1, ...(bookmark ? bookmarkLines(bookmark) : []))
  return `${lines.join('\n').trimEnd()}\n`
}
