/*
** ---------------------
** Title: admin.js
** Description: Extras for the admin. The forms save without them: the
**              long texts are plain text boxes until this script turns
**              them into the Markdown editor, which it gives a toolbar
**              over what is selected and a menu of blocks on /.
** ---------------------
*/
// The same steps the admin takes when it makes a file name from a title
const slugify = text => text
  .toLowerCase()
  .normalize('NFKD')
  .replace(/[^\w\s-]/g, '')
  .replace(/[\s_-]+/g, '-')
  .replace(/^-|-$/g, '')

/*
** Unsaved changes
** Description: Once you have typed in a form, the bar says so, Save turns
**              blue, and leaving the page asks first
** ---------------------
*/
let unsaved = false

const state = document.querySelector('[data-state]')

const markUnsaved = () => {
  unsaved = true
  document.documentElement.dataset.unsaved = ''
  if (state) state.textContent = 'Unsaved'
}

const typed = event => {
  if (event.target.closest('.form form') && !unsaved) markUnsaved()
}

// A save that was refused comes back with what was typed: that is not saved
// yet either. The field it is about has the focus, to put it right.
const refused = document.querySelector('.form > .notice--problem')

if (refused && document.getElementById('form')) {
  markUnsaved()
  document.querySelector(`#form [name="${refused.dataset.field}"]`)?.focus()
}

document.addEventListener('input', typed)
document.addEventListener('house-md:change', typed)

document.addEventListener('submit', () => {
  unsaved = false
})

window.addEventListener('beforeunload', event => {
  if (unsaved) event.preventDefault()
})

/*
** Save with the keyboard
** Description: Cmd+S or Ctrl+S saves the form you are typing in. It is
**              caught on the way down, before the Markdown editor sees
**              it: there the same keys would strike text through.
**              It only ever saves: the forms that delete and publish
**              are left to their own buttons.
** ---------------------
*/
document.addEventListener('keydown', event => {
  const command = (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey
  if (!command || event.key.toLowerCase() !== 's') return

  const saves = 'form:not(.form_delete, [action="/admin/publish/"])'
  const form  = event.target.closest(saves) || document.querySelector(`.form ${saves}`)
  if (!form) return

  event.preventDefault()
  event.stopPropagation()
  form.requestSubmit()
}, true)

// The search box's foot names the keys that save: on a Mac, the Mac's own
if (/Mac/.test(navigator.platform)) {
  for (const key of document.querySelectorAll('[data-save-key]')) key.textContent = '⌘S'
}

/*
** Title and lede
** Description: Each is one line. Return goes on to what comes next: from
**              the title to the lede, from the lede to the text.
** ---------------------
*/
document.addEventListener('keydown', event => {
  const line = event.target.closest('.doc_title, .doc_lede')
  if (!line || event.key !== 'Enter' || event.isComposing) return

  event.preventDefault()
  const fields = [...line.form.querySelectorAll('.doc_title, .doc_lede, house-md, .doc_text textarea')]
  const next   = fields[fields.indexOf(line) + 1]

  next?.focus()
})

/*
** Address
** Description: Shows the link an entry or a folder will get, as you
**              type its title or its address, in the folder that is picked
** ---------------------
<span data-address="example.com/" data-fallback="entry"></span>
** ---------------------
*/
const address = document.querySelector('[data-address]')

if (address) {
  const form = address.closest('form')
  const text = name => form.elements[name]?.value || ''

  const show = () => {
    const first = text('body').split(/\s+/).slice(0, 5).join(' ')
    const words = text('slug') || text('title') || text('name') || first
    const slug  = slugify(words) || address.dataset.fallback

    const into  = text('folder') || text('in') // an entry's folder, or the one a folder is in
    const under = into ? `${into}/` : ''

    address.textContent = `${address.dataset.address}${under}${slug}/`
  }

  form.addEventListener('input', show)
  form.addEventListener('house-md:change', show)
  show()
}

/*
** Markdown editor
** Description: Turns each long text box into House, 37signals' Markdown
**              editor: a toolbar, Cmd+B and Cmd+I, and pictures by
**              button or by dropping them on the text. The value stays
**              plain Markdown. If House cannot load, the text boxes stay.
**              data-house-tools keeps only the named toolbar buttons,
**              for short texts.
** ---------------------
<label for="body">Text</label>
<textarea id="body" name="body" rows="18" data-house="writing"></textarea>
<textarea id="note" name="note" rows="3" data-house="writing" data-house-tools="bold italic link"></textarea>
** ---------------------
*/
const areas = document.querySelectorAll('textarea[data-house]')

/*
** Marks
** Description: House shows the Markdown as it is typed, and marks what
**              each part is. Here the signs that are not words (a
**              heading's #, the stars around bold, a link's brackets and
**              address) step back, and a picture shows itself under its
**              line. Only the look changes: the text is the same text,
**              letter for letter, so House finds its place in it as before.
** ---------------------
*/
// For each part: the signs at its start, and at its end
const MARKS = [
  ['.h1, .h2, .h3, .h4, .h5, .h6', /^#+ /],
  ['.ul-li', /^- /],
  ['.ol-li', /^\d+\. /],
  ['.quote', /^> ?/],
  ['strong', /^(\*\*|__)/, /(\*\*|__)$/],
  ['em', /^[*_]/, /[*_]$/],
  ['s', /^~~/, /~~$/],
  ['mark', /^==/, /==$/],
  ['.code', /^`+\w*/, /`+$/],
  ['.link', /^\[/, /\]\([^)]*\)$/],
  ['.img', /^[\s\S]*$/],
]

// Letters from to to of a text, in a span of their own: faint by default
function faint(text, from, to, name = 'md_mark') {
  const signs = text.splitText(from)
  signs.splitText(to - from)

  const mark = document.createElement('span')
  mark.className = name
  signs.replaceWith(mark)
  mark.append(signs)
}

// What House leaves as plain lines: the rows of a table, in letters of one
// width so its columns stand under each other as they were typed, and the
// sign of a list inside a list. From the last one up, so the places of the
// ones above stay where they were.
const LINES = [
  [/^\|.*\|[ \t]*$/gm, 'md_table'],
  [/^[ \t]+(?:-|\d+\.) /gm, 'md_mark'],
]

function plainLines(text) {
  const lines = [...text.childNodes].filter(node => node.nodeType === Node.TEXT_NODE)

  for (const line of lines) {
    const found = LINES
      .flatMap(([pattern, name]) => [...line.data.matchAll(pattern)].map(match => ({ match, name })))
      .sort((a, b) => b.match.index - a.match.index)

    for (const { match, name } of found) faint(line, match.index, match.index + match[0].length, name)
  }
}

const fade = (text, pattern, atEnd) => {
  const found = text?.nodeType === Node.TEXT_NODE && pattern?.exec(text.data)
  if (!found || !found[0]) return

  if (atEnd) faint(text, found.index, found.index + found[0].length)
  else faint(text, 0, found[0].length)
}

// A picture is shown where its text is. One beside the text is shown from content/ (pictures.mjs),
// as it may not be on the site yet.
function picture(part, folder) {
  const [, alt, src] = /!\[(.*?)\]\((.*?)\)/.exec(part.textContent) ?? []
  if (!src) return

  const shown = document.createElement('span')
  const image = document.createElement('img')
  const local = folder === 'home' ? '/admin/content/' : `/admin/content/${folder}/`

  shown.className       = 'md_picture'
  shown.contentEditable = 'false'
  image.alt = alt
  image.src = /^(https?:|\/)/.test(src) ? src : `${local}${src}`
  shown.append(image)

  part.after(shown)
}

function decorate(text, folder) {
  plainLines(text)

  for (const [selector, start, end] of MARKS) {
    for (const part of text.querySelectorAll(selector)) {
      if (part.matches('.img')) picture(part, folder)
      fade(part.lastChild, end, true)
      fade(part.firstChild, start, false)
    }
  }
}

if (areas.length) {
  try {
    const { Document } = await import('/admin/house.min.js')

    // Each time House writes out the text, it gets its marks
    const render = Document.prototype.render
    Document.prototype.render = function () {
      render.call(this)
      decorate(this.contentElement, this.element.dataset.folder)
    }

    // A picture that is added goes on a line of its own, as a paragraph, not
    // into the words where the caret was. Its description is selected, to
    // be typed over: what it shows, for whoever cannot see it.
    Document.prototype.insertImage = function (name, address) {
      const { end: caret } = this.currentSelection
      const line  = this.content.indexOf('\n', caret)
      const start = line === -1 ? this.content.length : line // after the paragraph the caret is in
      const end   = start
      const before = this.content.slice(0, start)
      const after  = this.content.slice(end)
      const lead   = !before || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n'
      const trail  = after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n'
      const said   = name.replace(/\.\w+$/, '').replace(/[-_]+/g, ' ')

      this.replaceText(`${lead}![${said}](${address})${trail}`, start, end)
      this.select(start + lead.length + 2, start + lead.length + 2 + said.length)
    }

    for (const area of areas) {
      const editor = document.createElement('house-md')
      const label  = area.labels[0]

      editor.id = area.id
      editor.setAttribute('name', area.name)
      editor.dataset.folder     = area.dataset.house
      editor.dataset.uploadsUrl = `/admin/upload?folder=${area.dataset.house}`
      editor.style.setProperty('--rows', area.rows)
      editor.textContent = area.value

      if (area.required) editor.setAttribute('required', '')
      if (area.autofocus) editor.setAttribute('autofocus', '')

      if (label) {
        label.id = `${area.id}-label`
        editor.setAttribute('aria-labelledby', label.id)
      }

      area.replaceWith(editor)

      // The toolbar exists once the editor is in the page
      if (area.dataset.houseTools) {
        const tools = area.dataset.houseTools.split(' ')

        for (const tool of [...editor.toolbar.children]) {
          if (!tools.includes(tool.dataset.houseMdAction)) tool.remove()
        }
      }
    }
  } catch (error) {
    console.error('The Markdown editor did not load, so the plain text boxes stay.', error)
  }
}

/*
** A link that fills in
** Description: In a new entry whose title is still empty, a link that is
**              typed or pasted fills in the title, and the lede if it is
**              empty too, with what the page it leads to says about
**              itself (peek.mjs). What you typed yourself is never replaced.
** ---------------------
*/
const link = document.querySelector('#form [name="url"]')

if (link && !link.form.elements.original?.value) {
  const title = link.form.elements.title
  const lede  = link.form.elements.lede
  const token = link.form.elements.token.value
  let asked   = ''

  link.addEventListener('change', async () => {
    if (title.value.trim() || !link.validity.valid || !link.value || link.value === asked) return

    asked = link.value
    if (state) state.textContent = 'Looking at the link…'

    try {
      const body  = new URLSearchParams({ token, url: link.value })
      const found = await (await fetch('/admin/peek', { method: 'POST', body })).json()

      if (!title.value.trim() && found.title) title.value = found.title
      if (!lede.value.trim() && found.lede) lede.value = found.lede
      title.dispatchEvent(new Event('input', { bubbles: true }))
    } catch {}

    if (state) state.textContent = unsaved ? 'Unsaved' : ''
  })

  // A paste is a change at once, without leaving the field
  link.addEventListener('paste', () => setTimeout(() => link.dispatchEvent(new Event('change'))))
}

/*
** Older browsers
** Description: What the admin's page asks of the browser and a browser may
**              not do yet: a title and a lede that grow with what is
**              typed, and the buttons that open and close the dialog that
**              asks before a delete
** ---------------------
*/
if (!CSS.supports('field-sizing', 'content')) {
  const grow = line => {
    line.style.height = 'auto'
    line.style.height = `${line.scrollHeight}px`
  }

  for (const line of document.querySelectorAll('.doc_title, .doc_lede')) {
    grow(line)
    line.addEventListener('input', () => grow(line))
  }
}

if (!('command' in HTMLButtonElement.prototype)) {
  document.addEventListener('click', event => {
    const button = event.target.closest('button[commandfor]')
    const dialog = button && document.getElementById(button.getAttribute('commandfor'))

    if (button?.getAttribute('command') === 'show-modal') dialog?.showModal()
    if (button?.getAttribute('command') === 'close') dialog?.close()
  })
}

/*
** Toolbar
** Description: House's toolbar floats over the words that are selected,
**              and is out of sight while nothing is
** ---------------------
*/
function floatToolbar(editor) {
  const place = () => {
    const picked = getSelection()
    const range  = picked.rangeCount && picked.getRangeAt(0)
    const inside = range && !range.collapsed && editor.contentWrapper.contains(range.commonAncestorContainer)

    editor.toolbar.toggleAttribute('data-shown', Boolean(inside))
    if (!inside) return

    // Centred over the words, but within the text's edges, and under them
    // where there is no room above them for it under the bar
    const box   = range.getBoundingClientRect()
    const frame = editor.getBoundingClientRect()
    const top   = document.querySelector('.pane_bar')?.getBoundingClientRect().bottom ?? 0
    const half  = editor.toolbar.offsetWidth / 2
    const below = box.top - editor.toolbar.offsetHeight - 8 < top

    const left  = Math.min(Math.max(box.left + box.width / 2 - frame.left, half), frame.width - half)

    editor.toolbar.toggleAttribute('data-below', below)
    editor.toolbar.style.left = `${left}px`
    editor.toolbar.style.top  = `${(below ? box.bottom : box.top) - frame.top}px`
  }

  document.addEventListener('selectionchange', place)
}

/*
** Pasting a link
** Description: An address pasted over selected words makes them a link
** ---------------------
*/
function pasteLinks(editor) {
  editor.addEventListener('paste', event => {
    const text = event.clipboardData.getData('text/plain').trim()
    const { start, end, selection } = editor.document.currentSelection

    if (!selection || selection.includes('\n') || !/^https?:\/\/\S+$/.test(text)) return

    event.preventDefault()
    event.stopPropagation()
    editor.document.replaceText(`[${selection}](${text})`, start, end)
  }, true)
}

/*
** Blocks
** Description: A / at the start of a line opens a menu of what a line
**              can be. What is typed after it narrows the menu; arrows
**              move through it, Return or a click puts it in, and Escape
**              or a space leaves the / as it is. It writes the Markdown
**              the toolbar would: the text stays plain Markdown.
** ---------------------
*/
const BLOCKS = [
  { name: 'Heading', mark: '## ', words: 'heading title h2' },
  { name: 'Small heading', mark: '### ', words: 'heading subheading h3' },
  { name: 'List', mark: '- ', words: 'list bullet' },
  { name: 'Numbered list', mark: '1. ', words: 'list numbered ordered' },
  { name: 'Quote', mark: '> ', words: 'quote' },
  { name: 'Code', mark: '```\n\n```', caret: 4, words: 'code block' },
  { name: 'Rule', mark: '---\n', words: 'rule line divider' },
  { name: 'Picture', mark: '', key: 'drop', words: 'picture image photo upload' },
]

function blockMenu(editor) {
  const menu = document.createElement('ul')
  const text = editor.contentWrapper
  menu.className = 'slash'
  menu.id        = `${editor.id}-blocks`
  menu.setAttribute('role', 'listbox')
  menu.setAttribute('aria-label', 'Blocks')
  menu.hidden = true
  document.body.append(menu)

  // The text says the menu is open, and which block is chosen in it, to a screen reader
  const tell = open => {
    text.setAttribute('aria-expanded', String(open))
    if (open && found.length) text.setAttribute('aria-activedescendant', `${menu.id}-${at}`)
    else text.removeAttribute('aria-activedescendant')
  }

  text.setAttribute('aria-controls', menu.id)
  text.setAttribute('aria-autocomplete', 'list')

  let found = []
  let at    = 0

  // The line the caret is on, when it is a / and the words after it
  const asked = () => {
    const line  = editor.document.currentLine
    const typed = line.content.replace(/\n$/, '')
    const match = /^\/(\w*)$/.exec(typed)

    return match && editor.document.currentSelection.end === line.start + typed.length
      ? { start: line.start, end: line.start + typed.length, words: match[1].toLowerCase() }
      : null
  }

  const close = () => {
    menu.hidden = true
    tell(false)
  }

  const show = () => {
    menu.replaceChildren(...found.map((block, index) => {
      const item = document.createElement('li')
      const key  = document.createElement('kbd')

      item.className = 'slash_item'
      item.id        = `${menu.id}-${index}`
      item.setAttribute('role', 'option')
      item.setAttribute('aria-selected', String(index === at))
      item.textContent = block.name
      key.textContent  = block.key ?? block.mark.trim().split('\n')[0]
      item.append(key)
      item.addEventListener('mousedown', event => {
        event.preventDefault() // the editor keeps the caret
        put(block)
      })

      return item
    }))

    if (!found.length) menu.innerHTML = '<li class="slash_none">Nothing by that name</li>'
    menu.children[at]?.scrollIntoView({ block: 'nearest' })
    tell(true)
  }

  const put = block => {
    const line = asked()
    close()
    if (!line) return

    editor.document.replaceText(block.mark, line.start, line.end)
    if (block.caret) editor.document.select(line.start + block.caret, line.start + block.caret)
    if (block.name === 'Picture') editor.toolbar.querySelector('input[type="file"]')?.click()
  }

  const open = () => {
    const line = asked()
    if (!line) return close()

    found = BLOCKS.filter(block => block.words.split(' ').some(word => word.startsWith(line.words)))
    at    = Math.min(at, Math.max(found.length - 1, 0))

    // Under the caret, or over it where the window ends too soon
    const caret = getSelection().getRangeAt(0).getBoundingClientRect()
    menu.hidden = false
    show()

    const over = caret.bottom + 6 + menu.offsetHeight > innerHeight
    menu.style.left = `${Math.min(caret.left, innerWidth - menu.offsetWidth - 8)}px`
    menu.style.top  = `${over ? caret.top - 6 - menu.offsetHeight : caret.bottom + 6}px`
  }

  editor.addEventListener('house-md:change', () => {
    at = asked() && !menu.hidden ? at : 0
    open()
  })

  // Caught on the way down, before House turns Return into a new line
  editor.addEventListener('keydown', event => {
    if (menu.hidden) return

    if (event.key === 'Escape') close()
    else if (event.key === 'Enter' && found.length) put(found[at])
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      at = (at + (event.key === 'ArrowDown' ? 1 : -1) + found.length) % Math.max(found.length, 1)
      show()
    } else return

    event.preventDefault()
    event.stopPropagation()
  }, true)

  text.addEventListener('blur', close)
  document.querySelector('.pane_body')?.addEventListener('scroll', close, { passive: true })
}

/*
** Empty text
** Description: An empty editor says what it can do, as the title and the
**              lede do with their faint words
** ---------------------
*/
function sayWhenEmpty(editor) {
  const mark = () => editor.toggleAttribute('data-empty', editor.document.isEmpty)

  editor.addEventListener('house-md:change', mark)
  mark()
}

for (const editor of document.querySelectorAll('house-md')) {
  floatToolbar(editor)
  pasteLinks(editor)
  blockMenu(editor)
  sayWhenEmpty(editor)
}

/*
** Order
** Description: A folder's row in the menu can be dragged to another place
**              among the folders beside it: the ones in the same folder.
**              An entry's row in the list can be dragged onto a folder in
**              the menu, and moves into it. Each is sent as its form
**              would send it, and the page comes back with the change.
** ---------------------
<a class="menu_item" href="/admin/writing/" data-folder="writing">Writing</a>
<a class="list_row" href="/admin/entry?file=writing%2F2026-12-04-panes">…</a>
** ---------------------
*/
const folders  = [...document.querySelectorAll('.menu [data-folder]')]
const entries  = [...document.querySelectorAll('.pane--list .list_row[href^="/admin/entry?"]')]
const parentOf = row => row.dataset.folder.split('/').slice(0, -1).join('/')
const token    = document.querySelector('meta[name="csrf-token"]')?.content

let dragged // a folder's row
let moving  // an entry's file

// Sends a change, and goes where it leads. What went wrong is said in the bar.
async function send(action, fields, problem) {
  try {
    const response = await fetch(action, { method: 'POST', body: new URLSearchParams({ token, ...fields }) })
    if (response.ok) return location.assign(response.url)
  } catch {}

  if (state) state.textContent = problem
}

// The row that was moved by the keyboard has the focus again once the page is back
const moved = (() => {
  try {
    const path = sessionStorage.getItem('admin:moved')
    sessionStorage.removeItem('admin:moved')
    return path
  } catch { return null }
})()

for (const row of entries) {
  row.addEventListener('dragstart', event => {
    moving = new URL(row.href).searchParams.get('file')
    event.dataTransfer.effectAllowed = 'move'
  })

  row.addEventListener('dragend', () => { moving = null })
}

for (const row of folders) {
  row.draggable = true
  row.title     = 'Drag, or press Alt and an arrow, to move it among the folders beside it'

  if (row.dataset.folder === moved) row.focus()

  // Alt and an arrow: a place up or down, as a drag would
  row.addEventListener('keydown', event => {
    const step = { ArrowUp: 'up', ArrowDown: 'down' }[event.key]
    if (!step || !event.altKey) return

    event.preventDefault()
    try { sessionStorage.setItem('admin:moved', row.dataset.folder) } catch {}
    send('/admin/folder/move', { path: row.dataset.folder, step, back: location.pathname + location.search },
      'Not moved')
  })

  row.addEventListener('dragstart', event => {
    dragged = row
    event.dataTransfer.effectAllowed = 'move'
  })

  row.addEventListener('dragover', event => {
    if (moving) {
      event.preventDefault()
      row.dataset.drop = 'into'
      return
    }

    if (!dragged || row === dragged || parentOf(row) !== parentOf(dragged)) return

    event.preventDefault()
    const box = row.getBoundingClientRect()
    row.dataset.drop = event.clientY < box.top + box.height / 2 ? 'before' : 'after'
  })

  row.addEventListener('dragleave', () => delete row.dataset.drop)

  row.addEventListener('drop', event => {
    event.preventDefault()
    const where = row.dataset.drop
    delete row.dataset.drop

    if (moving) {
      send('/admin/entry/move', { file: moving, folder: row.dataset.folder },
        `Not moved: its address is taken in ${row.firstChild.textContent.trim()}`)
      return
    }

    const beside = folders.filter(each => parentOf(each) === parentOf(row) && each !== dragged)
    const to     = beside.indexOf(row) + (where === 'after' ? 1 : 0)

    const back = location.pathname + location.search
    send('/admin/folder/move', { path: dragged.dataset.folder, to, back }, 'Not moved')
  })

  row.addEventListener('dragend', () => { dragged = null })
}

/*
** Where you were
** Description: A save comes back to the same form, scrolled to where you
**              were in it: on a wide screen the pane scrolls, on a small
**              one the page. Kept for the one page that comes next.
** ---------------------
*/
const pane = document.querySelector('.pane_body')
const here = () => location.pathname + location.search.replace(/[?&](saved|nocover)\b/g, '')

document.addEventListener('submit', event => {
  if (event.target.id !== 'form') return

  const place = { at: here(), pane: pane?.scrollTop ?? 0, page: scrollY }
  try { sessionStorage.setItem('admin:place', JSON.stringify(place)) } catch {}
})

try {
  const place = JSON.parse(sessionStorage.getItem('admin:place'))
  sessionStorage.removeItem('admin:place')

  if (place?.at === here()) {
    pane?.scrollTo(0, place.pane)
    scrollTo(0, place.page)
  }
} catch {}
