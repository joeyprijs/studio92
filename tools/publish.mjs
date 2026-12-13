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
**
**              It goes in three steps, which the admin takes one by one:
**              look() builds and compares, plan() is the comparing itself,
**              and send() uploads. publish() is the command: it takes all
**              three and prints how they went.
** ---------------------
*/
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync, mkdirSync, readFileSync, readdirSync, statSync, utimesSync, writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { remember } from './addresses.mjs'
import { DIST, build } from './build.mjs'
import { ROOT } from './site.mjs'
import { count } from './text.mjs'

const STATE = join(ROOT, '.s92')
const SENT  = join(STATE, 'published.json') // what the host has: file name and a hash of its contents

/*
** Plan
** Description: What has to happen on the host for it to hold the site as
**              it is built now. now and before are every file by name,
**              with a hash of its contents: as built, and as last sent.
** ---------------------
*/
export function plan(now, before, all = false) {
  // all: every file is sent again. What is gone from the site is removed either way.
  const changed = Object.keys(now).filter(name => all || now[name] !== before[name])
  const removed = Object.keys(before).filter(name => !(name in now))

  // What a page needs goes up before the page, so a page is never there ahead of its stylesheet
  changed.sort((a, b) => b.startsWith('assets/') - a.startsWith('assets/'))

  // The folders a file is in, the outermost first
  const above = name => {
    const parts = dirname(name).split('/').filter(part => part !== '.')
    return parts.map((_, index) => parts.slice(0, index + 1).join('/'))
  }

  // The folders the changed files need, parents before children
  const folders = [...new Set(changed.flatMap(above))].sort()

  // A folder that lost its last file goes too, the innermost first: an empty
  // folder left behind answers for an address that should say "not found".
  // One that still holds something of yours is not empty, and stays.
  const kept    = new Set(Object.keys(now).flatMap(above))
  const emptied = [...new Set(removed.flatMap(above))].filter(folder => !kept.has(folder)).sort().reverse()

  return { changed, removed, folders, emptied }
}

/*
** Look
** Description: Builds the site and compares it with what was last sent.
**              Gives back what a publish would do, or the problem that
**              stops one. Nothing is sent.
** ---------------------
*/
export function look({ all = false } = {}) {
  const settings = join(ROOT, 'publish.json')

  if (!existsSync(settings)) {
    return { problem: 'Copy publish.example.json to publish.json and fill it in first.' }
  }

  const to = JSON.parse(readFileSync(settings, 'utf8'))

  if (!to.host || !to.user || !to.path) {
    return { problem: 'Fill in host, user and path in publish.json first.' }
  }

  // Without content/ the build is of the example, which should never go over a site
  if (!existsSync(join(ROOT, 'content'))) {
    return {
      problem: 'There is no content/ folder, so this would publish the example. '
        + 'Start with: cp -R example content',
    }
  }

  const { pages, warnings, entries } = build()

  const now = {}
  for (const name of readdirSync(DIST, { recursive: true }).sort()) {
    const file = join(DIST, name)
    if (statSync(file).isFile()) now[name] = createHash('sha1').update(readFileSync(file)).digest('hex')
  }

  const before = existsSync(SENT) ? JSON.parse(readFileSync(SENT, 'utf8')) : {}

  return { to, pages, warnings, entries, now, ...plan(now, before, all) }
}

/*
** Send
** Description: Does what look() found. Gives back whether it went well
**              (ok) and what there is to say about it (said).
**              quiet: what sftp prints is not shown but given back
**              (output), for the admin to show on its page.
** ---------------------
*/
// One commit per publish, named after the files that changed. Drafts are
// included: the repository is yours alone. Gives back what to say about it.
function keepHistory() {
  const folder = join(ROOT, 'content')
  if (!existsSync(join(folder, '.git'))) return ''

  const git = (...words) => spawnSync('git', ['-C', folder, ...words], { encoding: 'utf8' })

  git('add', '-A')
  const names = git('diff', '--cached', '--name-only').stdout.trim().split('\n').filter(Boolean)
  if (!names.length) return ''

  const more   = names.length > 3 ? ` and ${names.length - 3} more` : ''
  const result = git('commit', '-q', '-m', `Publish: ${names.slice(0, 3).join(', ')}${more}`)

  return result.status === 0
    ? `Content history: saved ${count(names.length, 'changed file', 'changed files')}.`
    : `Content history: not saved (${result.stderr.trim().split('\n')[0]}).`
}

export function send(found, { quiet = false } = {}) {
  const { to, pages, entries, now, changed, removed, folders, emptied } = found

  // Nothing to send. The admin reads the time of what was sent as "last published".
  if (!changed.length && !removed.length) {
    if (existsSync(SENT)) utimesSync(SENT, new Date(), new Date())
    remember(entries)
    return { ok: true, output: '', said: [keepHistory()].filter(Boolean) }
  }

  // Folders first. A leading - lets sftp carry on when one exists already.
  const batch = [
    ...folders.map(folder => `-mkdir "${to.path}/${folder}"`),
    ...changed.map(name => `put "${join(DIST, name)}" "${to.path}/${name}"`),
    ...removed.map(name => `-rm "${to.path}/${name}"`),
    ...emptied.map(folder => `-rmdir "${to.path}/${folder}"`),
  ].join('\n')

  mkdirSync(STATE, { recursive: true })
  const batchFile = join(STATE, 'batch.sftp')
  writeFileSync(batchFile, `${batch}\n`)

  // BatchMode=no still lets sftp ask for a password when there is no key.
  // With "key" set in publish.json, that key is used and no other.
  const options = ['-oBatchMode=no']
  if (to.key) options.push('-i', to.key.replace(/^~/, homedir()), '-oIdentitiesOnly=yes')
  if (to.port) options.push('-P', String(to.port))

  const result = spawnSync(
    'sftp',
    [...options, '-b', batchFile, `${to.user}@${to.host}`],
    quiet ? { encoding: 'utf8', timeout: 300000 } : { stdio: 'inherit' },
  )
  const output = quiet ? `${result.stdout || ''}\n${result.stderr || ''}` : ''

  if (result.status !== 0) {
    const failed = 'The upload did not finish. '
      + 'Nothing is marked as published, so the next publish tries again.'

    return { ok: false, output, said: [failed] }
  }

  writeFileSync(SENT, `${JSON.stringify(now, null, 1)}\n`)
  remember(entries)
  const sent = `${changed.length} uploaded, ${removed.length} removed`

  return {
    ok: true,
    output,
    said: [`Published: ${sent} (${pages} pages in the site).`, keepHistory()].filter(Boolean),
  }
}

/*
** Publish
** Description: The command: ./s92 publish. Prints what it does, and gives
**              back 0 if it went well and 1 if it did not.
** ---------------------
*/
export function publish({ dryRun = false, all = false } = {}) {
  const found = look({ all })

  if (found.problem) {
    console.error(found.problem)
    return 1
  }

  const { to, warnings, changed, removed, emptied } = found
  warnings.forEach(warning => console.warn(`Warning: ${warning}`))

  if (!changed.length && !removed.length) {
    console.log('Nothing to publish: the host is up to date.')
    if (!dryRun) send(found).said.forEach(line => console.log(line))
    return 0
  }

  changed.forEach(name => console.log(`  upload  ${name}`))
  removed.forEach(name => console.log(`  remove  ${name}`))
  emptied.forEach(folder => console.log(`  remove  ${folder}/`))

  if (dryRun) {
    const where = `${to.user}@${to.host}:${to.path}`

    console.log(`Dry run: ${changed.length} to upload, ${removed.length} to remove on ${where}. `
      + 'Nothing was sent.')
    return 0
  }

  const { ok, said } = send(found)
  said.forEach(line => (ok ? console.log(line) : console.error(line)))

  return ok ? 0 : 1
}
