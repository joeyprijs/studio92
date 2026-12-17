/*
** ---------------------
** Title: publish.mjs
** Description: The admin's publish page. It shows what would go up first:
**              what you changed, by name, and under that every file.
**              Publishing takes the same steps as ./s92 publish, which
**              also saves the history of content/.
** ---------------------
*/
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { readSite } from '../content.mjs'
import { look, send } from '../publish.mjs'
import { CONTENT } from '../site.mjs'
import { count, escape } from '../text.mjs'
import { FORM, docHeading, hidden, notice, toast, tools } from './form.mjs'
import { formOf } from './entries.mjs'
import { adminHref, edits, layout, page } from './layout.mjs'

const FAILED = 'It did not finish. Nothing is marked as published, so the next publish tries again.'

// What sftp printed, line by line, without the commands it repeats. Nor that
// a folder could not be made: before an upload each folder it needs is made,
// and one that is there already says "Failure", which means nothing.
const printed = output => output
  .split('\n')
  .map(line => line.trimEnd())
  .filter(line => line && !line.startsWith('sftp>') && !line.startsWith('*'))
  .filter(line => !/^remote mkdir ".*": Failure$/.test(line))

// What changed since the last publish, by what it is on the site: an entry
// with its picture and stylesheet as one, a folder, a page, the settings.
// Each once, as a name, what it is, and where its form is.
function byName() {
  const site  = readSite({ drafts: true })
  const pages = {
    'about.md':    ['About', '/admin/about/'],
    'colophon.md': ['Colophon', '/admin/colophon/'],
    'site.json':   ['Settings', '/admin/settings/'],
  }

  const named = path => {
    if (path === 'code') return ['The site\'s own stylesheets, scripts or tools', 'every page goes up']
    if (pages[path]) return [...pages[path].slice(0, 1), 'page', pages[path][1]]

    const folder = site.each.find(each => path === `${each.path}/folder.md`)
    const entry  = site.entries.find(each => path.replace(/\.\w+$/, '') === each.file)

    if (folder) return [folder.title, 'folder', adminHref(folder)]
    if (entry) return [entry.title, 'entry', formOf(entry)]
    return [path, 'file']
  }

  const each = edits().map(path => named(path))
  const seen = new Map(each.map(found => [`${found[1]} ${found[0]}`, found]))

  return [...seen.values()]
}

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
    if (now && went) return `${toast('Published.')}\n<p class="doc_lede">The site is up to date.</p>`
    if (now) return notice(FAILED, 'problem')
    if (!went) return ''
    if (nothing) return '<p class="doc_lede">The site is up to date.</p>'

    return `<p class="doc_lede">${count(changed.length, 'file', 'files')} to upload, `
      + `${removed.length + emptied.length} to remove.</p>`
  }

  const waiting = !now && history
    ? '<p class="field_hint">Your content history has '
      + `${count(history, 'unsaved change', 'unsaved changes')}. `
      + `Publishing saves ${history === 1 ? 'it' : 'them'}.</p>`
    : ''

  // What you changed, by name. A publish that is done has nothing waiting.
  const named = now ? [] : byName()
  const list  = named.length
    ? `<ul class="changes" role="list">
  ${named.map(([name, kind, href]) => `<li>${href ? `<a href="${href}">${escape(name)}</a>` : escape(name)}`
    + `<span>${kind}</span></li>`).join('\n  ')}
</ul>`
    : ''

  // There is a button when a publish would do something: send files, or save the history
  const label = changes.length ? 'Publish' : 'Save the history'
  const ready = !now && went && (changes.length || history)
  const form  = ready ? `<form method="post" action="/admin/publish/" id="${FORM}">${hidden({})}</form>` : ''

  return page(200, layout({
    title: 'Publish',
    here: 'publish',
    crumbs: ['publish'],
    tools: ready ? tools({ label, fresh: true }) : '',
    main: [
      docHeading('Publish'),
      summary(),
      list,
      waiting,
      warnings.map(warning => notice(escape(`Warning: ${warning}`), 'problem')).join('\n'),
      output.length
        ? `<details class="doc_more"${problem || (now && !went) ? ' open' : ''}>
  <summary class="doc_add">Every file</summary>
  <pre class="output">${escape(output.join('\n'))}</pre>
</details>`
        : '',
      form,
    ].join('\n'),
  }))
}

export const publishPreview = () => publishPage(false)
export const publishNow     = () => publishPage(true)
