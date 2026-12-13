/*
** ---------------------
** Title: publish.mjs
** Description: The admin's publish page. It shows what would go up first.
**              Publishing takes the same steps as ./s92 publish, which
**              also saves the history of content/.
** ---------------------
*/
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { look, send } from '../publish.mjs'
import { CONTENT } from '../site.mjs'
import { count, escape } from '../text.mjs'
import { hidden, notice } from './form.mjs'
import { layout, page } from './layout.mjs'

const FAILED = 'It did not finish. Nothing is marked as published, so the next publish tries again.'

// What sftp printed, line by line, without the commands it repeats. Nor that
// a folder could not be made: before an upload each folder it needs is made,
// and one that is there already says "Failure", which means nothing.
const printed = output => output
  .split('\n')
  .map(line => line.trimEnd())
  .filter(line => line && !line.startsWith('sftp>') && !line.startsWith('*'))
  .filter(line => !/^remote mkdir ".*": Failure$/.test(line))

// How many files in content/ changed since its history was last saved
function unsaved() {
  if (!existsSync(join(CONTENT, '.git'))) return 0

  const status = spawnSync('git', ['-C', CONTENT, 'status', '--porcelain'], { encoding: 'utf8' })
  return status.stdout.split('\n').filter(Boolean).length
}

// now: publish, and say how it went. Otherwise the page shows what a publish would do.
function publishPage(now) {
  // A build that breaks shows on the page, as any other problem does
  let found
  try { found = look() } catch (error) { found = { problem: String(error.stack || error) } }

  const { problem, warnings = [], changed = [], removed = [], emptied = [] } = found

  const result  = now && !problem ? send(found, { quiet: true }) : null
  const went    = result ? result.ok : !problem
  const nothing = !problem && !changed.length && !removed.length
  const history = unsaved()

  const changes = [
    ...changed.map(name => `upload  ${name}`),
    ...removed.map(name => `remove  ${name}`),
    ...emptied.map(folder => `remove  ${folder}/`),
  ]

  // What there is to read under the first line: what stopped it, what sftp
  // and the publish said, and then every file by name
  const output = [
    ...(problem ? [problem] : []),
    ...(nothing ? ['Nothing to publish: the host is up to date.'] : []),
    ...(result ? [...printed(result.output), ...result.said] : []),
    ...changes,
  ]

  // The first line: how the publish went, or what one would do
  const summary = () => {
    if (now) return went ? notice('Done.') : notice(FAILED, 'problem')
    if (!went) return ''
    if (nothing) return notice('The site is up to date.')

    return notice(`${count(changed.length, 'file', 'files')} to upload, `
      + `${removed.length + emptied.length} to remove.`)
  }

  const waiting = !now && history
    ? notice(`Your content history has ${count(history, 'unsaved change', 'unsaved changes')}. `
      + `Publishing saves ${history === 1 ? 'it' : 'them'}.`)
    : ''

  // There is a button when a publish would do something: send files, or save the history
  const label  = changes.length ? 'Publish' : 'Save the history'
  const button = !now && went && (changes.length || history)
    ? `<form method="post" action="/admin/publish/">
  ${hidden({})}
  <p class="form_actions"><button class="button button--primary" type="submit">${label}</button></p>
</form>`
    : ''

  return page(200, layout({
    title: 'Publish',
    section: 'publish',
    crumbs: ['publish'],
    main: [
      '<p class="form_kind">Publish</p>',
      summary(),
      waiting,
      warnings.map(warning => notice(escape(`Warning: ${warning}`), 'problem')).join('\n'),
      output.length ? `<pre class="output">${escape(output.join('\n'))}</pre>` : '',
      button,
    ].join('\n'),
  }))
}

export const publishPreview = () => publishPage(false)
export const publishNow     = () => publishPage(true)
