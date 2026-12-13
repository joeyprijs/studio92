/*
** ---------------------
** Title: addresses.mjs
** Description: An entry's address is the path of its folder and its name.
**              Moving it to another folder, or renaming a folder it is
**              in, gives it a new one, and the old one should still lead
**              to it. content/addresses.json keeps every address an entry
**              had when it was published, by the name of its file (the _
**              of a draft left out). A publish adds the addresses it sent
**              (remember), and a build turns each old one into a rule for
**              the host that leads on to the new (redirects).
**              An entry is known by its name, so one that gets another
**              name or day starts again: its old address is not kept.
** ---------------------
*/
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CONTENT } from './site.mjs'

const FILE = join(CONTENT, 'addresses.json')

const known = () => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {})
const nameOf = entry => entry.stem.replace(/^_/, '')

// Rules for an Apache host (.htaccess): each old address of an entry leads to
// where it is now, unless that address is a page of the site again (paths).
export function redirects(entries, paths) {
  const kept  = known()
  const pages = new Set(paths)
  const exact = path => path.slice(1).replace(/[.*+?^$()|[\]\\]/g, '\\$&')

  return entries.flatMap(entry => (kept[nameOf(entry)] ?? [])
    .filter(old => old !== entry.href && !pages.has(old))
    .map(old => `RewriteRule ^${exact(old)}?$ ${entry.href} [R=301,L]`))
}

// After a publish: the address each published entry has now is one it had
export function remember(entries) {
  const kept   = known()
  let changed  = false

  for (const entry of entries) {
    const had = kept[nameOf(entry)] ??= []

    if (!had.includes(entry.href)) {
      had.push(entry.href)
      changed = true
    }
  }

  if (changed) writeFileSync(FILE, `${JSON.stringify(kept, null, 1)}\n`)
}
