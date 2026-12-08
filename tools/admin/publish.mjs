/*
** ---------------------
** Title: publish.mjs
** Description: The admin's publish page. It shows what would go up first.
**              Publishing runs the same command as ./s92 publish, which
**              also saves the history of content/.
** ---------------------
*/
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { CONTENT, ROOT } from '../site.mjs'
import { count, escape } from '../text.mjs'
import { hidden, notice } from './form.mjs'
import { layout, page } from './layout.mjs'

const FAILED = 'It did not finish. Nothing is marked as published, so the next publish tries again.'

// Runs ./s92 with these words, as you would in a terminal, and waits for it
const run = (...words) => spawnSync(process.execPath, [join(ROOT, 's92'), ...words], {
  encoding: 'utf8',
  timeout: 300000,
})

// What the command printed, line by line, without what sftp says of its own
const printed = result => `${result.stdout || ''}\n${result.stderr || ''}`
  .split('\n')
  .map(line => line.trimEnd())
  .filter(line => line && !line.startsWith('sftp>') && !line.startsWith('*'))

// How many files in content/ changed since its history was last saved
function unsaved() {
  if (!existsSync(join(CONTENT, '.git'))) return 0

  const status = spawnSync('git', ['-C', CONTENT, 'status', '--porcelain'], { encoding: 'utf8' })
  return status.stdout.split('\n').filter(Boolean).length
}

// sent: the command has published, and this page says how it went. Otherwise
// it was a dry run, and the page shows what a publish would do.
function publishPage(result, sent) {
  const went     = result.status === 0
  const lines    = printed(result)
  const changes  = lines.filter(line => /^\s+(upload|remove)\s/.test(line))
  const warnings = lines.filter(line => line.startsWith('Warning:'))
  const known    = line => changes.includes(line) || warnings.includes(line) || line.startsWith('Dry run')
  const output   = [...lines.filter(line => !known(line)), ...changes.map(line => line.trim())]
  const uploads  = changes.filter(line => /^\s+upload\s/.test(line)).length
  const history  = unsaved()

  // The first line: how the publish went, or what one would do
  const summary = () => {
    if (sent) return went ? notice('Done.') : notice(FAILED, 'problem')
    if (!went) return ''
    if (!changes.length) return notice('The site is up to date.')

    const removals = changes.length - uploads
    return notice(`${count(uploads, 'file', 'files')} to upload, ${removals} to remove.`)
  }

  const waiting = !sent && history
    ? notice(`Your content history has ${count(history, 'unsaved change', 'unsaved changes')}. `
      + `Publishing saves ${history === 1 ? 'it' : 'them'}.`)
    : ''

  // There is a button when a publish would do something: send files, or save the history
  const label  = changes.length ? 'Publish' : 'Save the history'
  const button = !sent && went && (changes.length || history)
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
      warnings.map(warning => notice(escape(warning), 'problem')).join('\n'),
      output.length ? `<pre class="output">${escape(output.join('\n'))}</pre>` : '',
      button,
    ].join('\n'),
  }))
}

export const publishPreview = () => publishPage(run('publish', '--dry-run'), false)
export const publishNow     = () => publishPage(run('publish'), true)
