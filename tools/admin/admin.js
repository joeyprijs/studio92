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

const typed = event => {
  if (!event.target.closest('.form form') || unsaved) return

  unsaved = true
  document.documentElement.dataset.unsaved = ''
  if (state) state.textContent = 'Unsaved'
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

if (areas.length) {
  try {
    await import('/admin/house.min.js')

    for (const area of areas) {
      const editor = document.createElement('house-md')
      const label  = area.labels[0]

      editor.id = area.id
      editor.setAttribute('name', area.name)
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

    const box   = range.getBoundingClientRect()
    const frame = editor.getBoundingClientRect()

    editor.toolbar.style.left = `${box.left + box.width / 2 - frame.left}px`
    editor.toolbar.style.top  = `${box.top - frame.top}px`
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
  menu.className = 'slash'
  menu.setAttribute('role', 'listbox')
  menu.hidden = true
  document.body.append(menu)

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

  const close = () => { menu.hidden = true }

  const show = () => {
    menu.replaceChildren(...found.map((block, index) => {
      const item = document.createElement('li')
      const key  = document.createElement('kbd')

      item.className = 'slash_item'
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

    const caret = getSelection().getRangeAt(0).getBoundingClientRect()
    menu.style.left = `${caret.left}px`
    menu.style.top  = `${caret.bottom + 6}px`
    menu.hidden = false
    show()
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

  editor.contentWrapper.addEventListener('blur', close)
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
**              The move is sent as the Up and Down buttons once sent it,
**              with the place it goes to, and the page comes back with
**              the new order.
** ---------------------
<a class="menu_item" href="/admin/writing/" data-folder="writing">Writing</a>
** ---------------------
*/
const rows     = [...document.querySelectorAll('.menu [data-folder]')]
const parentOf = row => row.dataset.folder.split('/').slice(0, -1).join('/')
const token    = document.querySelector('meta[name="csrf-token"]')?.content

let dragged

for (const row of rows) {
  row.draggable = true
  row.title     = 'Drag to move it among the folders beside it'

  row.addEventListener('dragstart', event => {
    dragged = row
    event.dataTransfer.effectAllowed = 'move'
  })

  row.addEventListener('dragover', event => {
    if (!dragged || row === dragged || parentOf(row) !== parentOf(dragged)) return

    event.preventDefault()
    const box = row.getBoundingClientRect()
    row.dataset.drop = event.clientY < box.top + box.height / 2 ? 'before' : 'after'
  })

  row.addEventListener('dragleave', () => delete row.dataset.drop)

  row.addEventListener('drop', async event => {
    event.preventDefault()

    const beside = rows.filter(each => parentOf(each) === parentOf(row) && each !== dragged)
    const to     = beside.indexOf(row) + (row.dataset.drop === 'after' ? 1 : 0)
    const body   = new URLSearchParams({ token, path: dragged.dataset.folder, to, back: '/admin/' })

    delete row.dataset.drop
    await fetch('/admin/folder/move', { method: 'POST', body })
    location.reload()
  })

  row.addEventListener('dragend', () => { dragged = null })
}
