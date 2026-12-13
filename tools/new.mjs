/*
** ---------------------
** Title: new.mjs
** Description: Starts an entry in a folder: makes the file with today's
**              date and a header to fill in, then opens it in your editor.
** ---------------------
*/
import { spawnSync } from 'node:child_process'
import { existsSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { ROOT } from './site.mjs'
import { slugify, today } from './text.mjs'

// folder: where in content/ it goes, as writing/notes. words: its title.
export function create([folder = '', ...words]) {
  const into = join(ROOT, 'content', folder)

  if (!existsSync(join(ROOT, 'content'))) {
    console.error('There is no content/ folder yet. Start from the example: cp -R example content')
    return
  }

  if (!folder || !existsSync(into) || !statSync(into).isDirectory()) {
    console.error(`Name a folder of content/ first, as: ./s92 new writing ${words.join(' ') || 'A title'}`)
    process.exitCode = 1
    return
  }

  const title = words.join(' ')
  const slug  = slugify(title) || 'entry'

  // A second entry with the same name on the same day gets a number
  let file = join(into, `${today()}-${slug}.md`)
  for (let number = 2; existsSync(file); number++) file = join(into, `${today()}-${slug}-${number}.md`)

  writeFileSync(file, `---\ntitle: ${title}\nlede: \n---\n\n`)
  console.log(`Created ${relative(ROOT, file)}`)

  const editor = process.env.VISUAL || process.env.EDITOR
  if (editor) spawnSync(`${editor} "${file}"`, { stdio: 'inherit', shell: true })
  else if (process.platform === 'darwin') spawnSync('open', [file])
}
