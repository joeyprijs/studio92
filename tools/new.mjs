/*
** ---------------------
** Title: new.mjs
** Description: Starts a notebook entry: makes the file with today's date
**              and the right header, then opens it in your editor.
** ---------------------
*/
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { ROOT, slugify } from './content.mjs'

const NOTEBOOK = join(ROOT, 'content', 'notebook')

const HEADERS = {
  text:  title => `title: ${title}\nlede: `,
  quote: ()    => 'by: \nsource: ',
  link:  title => `title: ${title}\nurl: `,
  photo: title => `title: ${title}\nimage: \nalt: `,
}

export function create(words) {
  if (!existsSync(join(ROOT, 'content'))) {
    console.error('There is no content/ folder yet. Start from the example: cp -R example content')
    return
  }

  const kind  = words[0] in HEADERS ? words.shift() : 'text'
  const title = words.join(' ')

  const now   = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const slug  = slugify(title) || kind

  // A second entry with the same name on the same day gets a number
  let file = join(NOTEBOOK, `${today}-${slug}.md`)
  for (let number = 2; existsSync(file); number++) file = join(NOTEBOOK, `${today}-${slug}-${number}.md`)

  mkdirSync(NOTEBOOK, { recursive: true })
  writeFileSync(file, `---\n${HEADERS[kind](title)}\n---\n\n`)
  console.log(`Created ${relative(ROOT, file)}`)

  const editor = process.env.VISUAL || process.env.EDITOR
  if (editor) spawnSync(`${editor} "${file}"`, { stdio: 'inherit', shell: true })
  else if (process.platform === 'darwin') spawnSync('open', [file])
}
