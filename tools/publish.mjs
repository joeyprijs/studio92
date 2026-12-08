/*
** ---------------------
** Title: publish.mjs
** Description: Builds the site without drafts and uploads it over SFTP.
**              Only files that changed since the last publish are sent,
**              and files that are gone are removed from the host.
**              Where to upload is set in publish.json, which stays on
**              your machine and out of the repository.
**              If content/ is a git repository, a publish also commits
**              what changed there, so your writing has a history.
** ---------------------
*/
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync, mkdirSync, readFileSync, readdirSync, statSync, utimesSync, writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { DIST, build } from './build.mjs'
import { ROOT } from './site.mjs'
import { count } from './text.mjs'

const STATE = join(ROOT, '.s92')
const SENT  = join(STATE, 'published.json') // what the host has: file name and a hash of its contents

// One commit per publish, named after the files that changed. Drafts are
// included: the repository is yours alone.
function keepHistory() {
  const folder = join(ROOT, 'content')
  if (!existsSync(join(folder, '.git'))) return

  const git = (...words) => spawnSync('git', ['-C', folder, ...words], { encoding: 'utf8' })

  git('add', '-A')
  const names = git('diff', '--cached', '--name-only').stdout.trim().split('\n').filter(Boolean)
  if (!names.length) return

  const more   = names.length > 3 ? ` and ${names.length - 3} more` : ''
  const result = git('commit', '-q', '-m', `Publish: ${names.slice(0, 3).join(', ')}${more}`)

  if (result.status === 0) {
    console.log(`Content history: saved ${count(names.length, 'changed file', 'changed files')}.`)
  } else {
    console.log(`Content history: not saved (${result.stderr.trim().split('\n')[0]}).`)
  }
}

export function publish({ dryRun = false, all = false } = {}) {
  const settings = join(ROOT, 'publish.json')

  if (!existsSync(settings)) {
    console.error('Copy publish.example.json to publish.json and fill it in first.')
    return 1
  }

  const { host, user, path, port, key } = JSON.parse(readFileSync(settings, 'utf8'))

  if (!host || !user || !path) {
    console.error('Fill in host, user and path in publish.json first.')
    return 1
  }

  // Without content/ the build is of the example, which should never go over a site
  if (!existsSync(join(ROOT, 'content'))) {
    console.error('There is no content/ folder, so this would publish the example. '
      + 'Start with: cp -R example content')
    return 1
  }

  const { pages, warnings } = build()
  warnings.forEach(warning => console.warn(`Warning: ${warning}`))

  const now = {}
  for (const name of readdirSync(DIST, { recursive: true }).sort()) {
    const file = join(DIST, name)
    if (statSync(file).isFile()) now[name] = createHash('sha1').update(readFileSync(file)).digest('hex')
  }

  // --all sends every file again. What is gone from the site is removed either way.
  const before  = existsSync(SENT) ? JSON.parse(readFileSync(SENT, 'utf8')) : {}
  const changed = Object.keys(now).filter(name => all || now[name] !== before[name])
  const removed = Object.keys(before).filter(name => !(name in now))

  // What a page needs goes up before the page, so a page is never there ahead of its stylesheet
  changed.sort((a, b) => b.startsWith('assets/') - a.startsWith('assets/'))

  if (!changed.length && !removed.length) {
    console.log('Nothing to publish: the host is up to date.')
    if (!dryRun) {
      // The admin reads this file's time as "last published"
      if (existsSync(SENT)) utimesSync(SENT, new Date(), new Date())
      keepHistory()
    }
    return 0
  }

  // The folders a file is in, the outermost first
  const above = name => {
    const parts = dirname(name).split('/').filter(part => part !== '.')
    return parts.map((_, index) => parts.slice(0, index + 1).join('/'))
  }

  // Folders first, parents before children. A leading - lets sftp carry on when one exists already.
  const folders = [...new Set(changed.flatMap(above))].sort()

  // A folder that lost its last file goes too, the innermost first: an empty
  // folder left behind answers for an address that should say "not found".
  // One that still holds something of yours is not empty, and stays.
  const kept    = new Set(Object.keys(now).flatMap(above))
  const emptied = [...new Set(removed.flatMap(above))].filter(folder => !kept.has(folder)).sort().reverse()

  const batch = [
    ...folders.map(folder => `-mkdir "${path}/${folder}"`),
    ...changed.map(name => `put "${join(DIST, name)}" "${path}/${name}"`),
    ...removed.map(name => `-rm "${path}/${name}"`),
    ...emptied.map(folder => `-rmdir "${path}/${folder}"`),
  ].join('\n')

  changed.forEach(name => console.log(`  upload  ${name}`))
  removed.forEach(name => console.log(`  remove  ${name}`))
  emptied.forEach(folder => console.log(`  remove  ${folder}/`))

  if (dryRun) {
    const where = `${user}@${host}:${path}`

    console.log(`Dry run: ${changed.length} to upload, ${removed.length} to remove on ${where}. `
      + 'Nothing was sent.')
    return 0
  }

  mkdirSync(STATE, { recursive: true })
  const batchFile = join(STATE, 'batch.sftp')
  writeFileSync(batchFile, `${batch}\n`)

  // BatchMode=no still lets sftp ask for a password when there is no key.
  // With "key" set in publish.json, that key is used and no other.
  const options = ['-oBatchMode=no']
  if (key) options.push('-i', key.replace(/^~/, homedir()), '-oIdentitiesOnly=yes')
  if (port) options.push('-P', String(port))

  const result = spawnSync('sftp', [...options, '-b', batchFile, `${user}@${host}`], { stdio: 'inherit' })

  if (result.status !== 0) {
    console.error('The upload did not finish. '
      + 'Nothing is marked as published, so the next publish tries again.')
    return 1
  }

  writeFileSync(SENT, `${JSON.stringify(now, null, 1)}\n`)
  const sent = `${changed.length} uploaded, ${removed.length} removed`

  console.log(`Published: ${sent} (${pages} pages in the site).`)
  keepHistory()
  return 0
}
