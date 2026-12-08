/*
** ---------------------
** Title: new.mjs
** Description: Starts an entry in the writing: makes the file with today's
**              date and a header to fill in, then opens it in your editor.
** ---------------------
*/
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { ROOT } from './site.mjs'
import { slugify, today } from './text.mjs'

const WRITING = join(ROOT, 'content', 'writing')

export function create(words) {
  if (!existsSync(join(ROOT, 'content'))) {
    console.error('There is no content/ folder yet. Start from the example: cp -R example content')
    return
  }

  const title = words.join(' ')
  const slug  = slugify(title) || 'entry'

  // A second entry with the same name on the same day gets a number
  let file = join(WRITING, `${today()}-${slug}.md`)
  for (let number = 2; existsSync(file); number++) file = join(WRITING, `${today()}-${slug}-${number}.md`)

  mkdirSync(WRITING, { recursive: true })
  writeFileSync(file, `---\ntitle: ${title}\nlede: \n---\n\n`)
  console.log(`Created ${relative(ROOT, file)}`)

  const editor = process.env.VISUAL || process.env.EDITOR
  if (editor) spawnSync(`${editor} "${file}"`, { stdio: 'inherit', shell: true })
  else if (process.platform === 'darwin') spawnSync('open', [file])
}
