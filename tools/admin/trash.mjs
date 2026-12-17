/*
** ---------------------
** Title: trash.mjs
** Description: An entry that is deleted is kept aside for a week, so the
**              delete can be undone. Its files go to .s92/trash/, under
**              the moment it was deleted, in the folders they were in.
**              Older ones are cleared away at the next delete.
** ---------------------
*/
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { dirname, join, sep } from 'node:path'
import { CONTENT, ROOT } from '../site.mjs'

const TRASH = join(ROOT, '.s92', 'trash')
const WEEK  = 7 * 24 * 60 * 60 * 1000

// What is there is moved: content/ and .s92/ lie on the same disk
const move = (from, to) => {
  mkdirSync(dirname(to), { recursive: true })
  renameSync(from, to)
}

// Puts the files of an entry aside (file: its path in content/, kinds: the
// ends of its files). Gives back where they are: the moment, as a number.
export function trash(file, kinds) {
  clear()

  const stamp = String(Date.now())

  for (const kind of kinds) {
    const was = join(CONTENT, `${file}.${kind}`)
    if (existsSync(was)) move(was, join(TRASH, stamp, `${file}.${kind}`))
  }

  return stamp
}

// Puts them back where they were, unless something has taken their place
// since, or fits (given the entry's file) says it no longer fits there: its
// folder is gone, or another entry has its address. Gives back the entry's
// file, as trash() was given it, or nothing.
export function untrash(stamp, fits) {
  const kept = join(TRASH, stamp)
  if (!/^\d+$/.test(stamp) || !existsSync(kept)) return ''

  const names = readdirSync(kept, { recursive: true }).filter(name => statSync(join(kept, name)).isFile())
  const text  = names.find(name => name.endsWith('.md'))
  const file  = text ? text.slice(0, -'.md'.length).split(sep).join('/') : ''

  if (!file || !fits(file) || names.some(name => existsSync(join(CONTENT, name)))) return ''

  for (const name of names) move(join(kept, name), join(CONTENT, name))
  rmSync(kept, { recursive: true, force: true })

  return file
}

// What was deleted more than a week ago goes for good
function clear() {
  if (!existsSync(TRASH)) return

  for (const stamp of readdirSync(TRASH)) {
    if (Date.now() - Number(stamp) > WEEK) rmSync(join(TRASH, stamp), { recursive: true, force: true })
  }
}
