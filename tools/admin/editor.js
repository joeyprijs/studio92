/*
** ---------------------
** Title: editor.js
** Description: The Markdown editor of the admin: House, 37signals' editor,
**              in place of each long text box (admin.js brings it in).
**              Here it gets its marks, a toolbar over what is selected, a
**              menu of blocks on /, links by pasting an address over words,
**              and a word for when the text is empty. What it saves is the
**              same plain Markdown.
** ---------------------
*/
/*
** Marks
** Description: House shows the Markdown as it is typed, and marks what
**              each part is. Here the signs that are not words (a
**              heading's #, the stars around bold, a link's brackets and
**              address) are out of sight, so bold reads as bold and a link
**              as a link, until the caret is in that part: then they show,
**              faint, to be changed. A list shows bullets, a numbered one
**              its numbers, a rule is drawn as a line, and a picture shows itself under
**              its line. Only the look changes: the text is the same text,
**              letter for letter, so House finds its place in it as before.
** ---------------------
*/
// For each part: the signs at its start, and at its end, and how they are
// kept: out of sight until the caret is in the part (md_mark), or faint (md_bullet)
const MARKS = [
  ['.h1, .h2, .h3, .h4, .h5, .h6', /^#+ /],
  ['.ul-li', /^- /],
  ['.md_nested', /^[ \t]+- /],
  ['.ol-li', /^\d+\. /, null, 'md_bullet'],
  ['.hr', /^-+$/],
  ['.quote', /^> ?/],
  ['strong', /^(\*\*|__)/, /(\*\*|__)$/],
  ['em', /^[*_]/, /[*_]$/],
  ['s', /^~~/, /~~$/],
  ['mark', /^==/, /==$/],
  ['.code', /^(```\w*|`+)/, /`+$/], // a block's fence takes its language along, inline code does not
  ['.link', /^\[/, /\]\([^)]*\)$/],
  ['.img', /^[\s\S]*$/],
]

// House finds its marks with patterns run over the whole text, so an underscore
// in one paragraph or block of code could start italics that end in the next.
// Here each paragraph is marked on its own, and code is not marked at all.
const escape = text => text.replace(/[&<>"']/g, sign => `&#${sign.charCodeAt(0)};`)
const code = text => `<span class="code">${escape(text)}</span>`

function marked(text, mark) {
  return text.split(/(^```.*?```$|\n{2,})/ms).map((piece, at) => {
    if (at % 2) return piece.startsWith('`') ? code(piece) : piece

    // Inline code is set aside while the paragraph is marked, then put back
    const inline = []
    const held = piece.replace(/`[^`\n]+`/g, part => `${inline.push(part) - 1}`)
    return mark(held).replace(/(\d+)/g, (_, index) => code(inline[index]))
  }).join('')
}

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
  [/^[ \t]+- .*$/gm, 'ul-li md_nested'], // a list in a list: House marks only the outer one
  [/^[ \t]+\d+\. /gm, 'md_bullet'],
]

function plainLines(text) {
  const lines = [...text.childNodes].filter(node => node.nodeType === Node.TEXT_NODE)

  for (const line of lines) {
    const found = LINES
      .flatMap(([pattern, name]) => [...line.data.matchAll(pattern)].map(match => ({ match, name })))
      .sort((a, b) => b.match.index - a.match.index)

    for (const { match, name } of found) faint(line, match.index, match.index + match[0].length, name)
  }

  const rows = [...text.querySelectorAll('.md_table')]
  rows.forEach((row, index) => tableRow(row, rows[index + 1]))
}

// In a row of a table the bars between its cells are faint, and so is all
// of the row of dashes under its head: the words are what is read. The row
// over the dashes is the head.
const dashes = row => /^[\s|:-]+$/.test(row?.textContent ?? '')

function tableRow(row, next) {
  const cells = row.firstChild
  if (dashes(row)) return row.classList.add('md_bullet')
  if (dashes(next)) row.classList.add('md_head')

  const bars = [...cells.data.matchAll(/\|/g)].reverse()
  for (const bar of bars) faint(cells, bar.index, bar.index + 1, 'md_bullet')
}

const fade = (text, pattern, atEnd, name) => {
  const found = text?.nodeType === Node.TEXT_NODE && pattern?.exec(text.data)
  if (!found || !found[0]) return

  if (atEnd) faint(text, found.index, found.index + found[0].length, name)
  else faint(text, 0, found[0].length, name)
}

// The parts the caret is in (or the selection starts or ends in) show their
// signs: each part from the caret up to the text that has signs of its own
function reveal(text) {
  for (const open of text.querySelectorAll('.md_open')) open.classList.remove('md_open')

  const picked = getSelection()
  if (!picked.rangeCount) return

  const range = picked.getRangeAt(0)
  for (const node of [range.startContainer, range.endContainer]) {
    let part = node.nodeType === Node.TEXT_NODE ? node.parentElement : node

    while (part && part !== text && text.contains(part)) {
      if (part.querySelector(':scope > .md_mark')) part.classList.add('md_open')
      part = part.parentElement
    }
  }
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
  shown.title = 'Click to change its description'
  shown.append(image)

  // Its text is out of sight: a click selects it, which shows it, to be changed
  shown.addEventListener('mousedown', event => {
    const editor = part.closest('house-md')
    const at     = editor.document.content.indexOf(part.textContent)
    if (at < 0) return

    event.preventDefault()
    editor.contentWrapper.focus({ preventScroll: true })
    editor.document.select(at + 2, at + 2 + alt.length)
  })

  part.after(shown)
}

const COMMAND = navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'

// A block of code, over more than one line, is a block of its own; a link
// says how to open it
function decorate(text, folder) {
  plainLines(text)

  for (const [selector, start, end, name = 'md_mark'] of MARKS) {
    for (const part of text.querySelectorAll(selector)) {
      if (part.matches('.img')) picture(part, folder)
      if (part.matches('.code') && part.textContent.includes('\n')) part.classList.add('md_block')
      if (part.matches('.link')) part.title = `${COMMAND}-click to open`
      fade(part.lastChild, end, true, name)
      fade(part.firstChild, start, false, name)
    }
  }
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
** Pasting
** Description: An address pasted over selected words makes them a link. A
**              picture that is pasted, such as a screenshot, is sent as a
**              dropped one is, and goes into the text the same way.
** ---------------------
*/
function pastes(editor) {
  editor.addEventListener('paste', event => {
    const pictures = [...event.clipboardData.files].filter(file => file.type.startsWith('image/'))

    if (pictures.length) {
      event.preventDefault()
      event.stopPropagation()

      // House's own upload: it sends the file, then puts the picture in the text. A pasted
      // picture has no name of its own (image.png), so it is named after the entry's address.
      const slug = document.querySelector('#form [name="slug"]')
      const name = slug?.value || slug?.placeholder || 'picture'

      for (const file of pictures) {
        const upload = document.createElement('house-md-upload')
        upload.file       = new File([file], `${name}.${file.type.split('/')[1]}`, { type: file.type })
        upload.uploadsURL = editor.dataset.uploadsUrl
        editor.append(upload)
      }
      return
    }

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
// A table of two columns and an empty row, the caret in its first cell
const TABLE = '| Name | Note |\n|------|------|\n|  |  |'

const BLOCKS = [
  { name: 'Heading', mark: '## ', words: 'heading title h2' },
  { name: 'Small heading', mark: '### ', words: 'heading subheading h3' },
  { name: 'List', mark: '- ', words: 'list bullet' },
  { name: 'Numbered list', mark: '1. ', words: 'list numbered ordered' },
  { name: 'Quote', mark: '> ', words: 'quote' },
  { name: 'Code', mark: '```\n\n```', caret: 4, words: 'code block' },
  { name: 'Table', mark: TABLE, caret: TABLE.length - 5, key: '| |', words: 'table grid columns' },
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
** Opening a link
** Description: A link in the text opens in a new tab with Cmd (or Ctrl)
**              and a click, as in an editor; a plain click places the caret
** ---------------------
*/
function openLinks(editor) {
  editor.contentWrapper.addEventListener('click', event => {
    const link = event.target.closest('.link')
    if (!link || !(event.metaKey || event.ctrlKey)) return

    const address = /\]\(([^)\s]+)/.exec(link.textContent)?.[1]
    if (!address) return

    event.preventDefault()
    open(new URL(address, location.origin).href, '_blank', 'noreferrer')
  })
}

/*
** Backspace at the start
** Description: At the start of a list item, a heading or a quote, Backspace
**              takes away its sign, which is out of sight, and leaves a line
**              of plain text: one key, as in any editor, not one per sign
** ---------------------
*/
function backspaces(editor) {
  editor.addEventListener('keydown', event => {
    if (event.key !== 'Backspace' || event.metaKey || event.ctrlKey || event.altKey) return

    const { start, end } = editor.document.currentSelection
    const text = editor.document.content
    const from = text.lastIndexOf('\n', start - 1) + 1

    if (start !== end || !/^[ \t]*(?:-|\d+\.|>|#{1,6}) $/.test(text.slice(from, start))) return

    event.preventDefault()
    event.stopPropagation()
    editor.document.replaceText('', from, start)
  }, true)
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
    const { Document } = await import('/admin/house.min.js')

    // House marks a piece of text by writing it into an element of its own
    const render = Document.prototype.render
    const mark = text => {
      const piece = { content: `\n${text}\n`, contentElement: document.createElement('div') }
      render.call(piece)
      return piece.contentElement.innerHTML.replace(/<wbr>$/, '').slice(1, -1)
    }

    // Each time House writes out the text, it gets its marks
    Document.prototype.render = function () {
      this.contentElement.innerHTML = marked(this.content, mark) + '<wbr/>'
      decorate(this.contentElement, this.element.dataset.folder)
      reveal(this.contentElement)
    }

    // Return in a list starts the next item, with its indent and its sign, the
    // next number for a numbered one. In one step, so the caret is where it is meant to be after it.
    Document.prototype.insertParagraph = function (start, end) {
      const from = this.content.lastIndexOf('\n', start - 1) + 1
      const to   = this.content.indexOf('\n', start)
      const line = this.content.slice(from, to === -1 ? this.content.length : to)
      const item = /^([ \t]*)(?:-|(\d+)\.) /.exec(line)

      if (!item) return this.replaceText('\n', start, end)
      // An empty item ends the list, with an empty line after it, so what comes next is no part of it
      if (line.trim() === item[0].trim()) return this.replaceText('\n', from, from + item[0].length)

      const sign = item[2] ? `${Number(item[2]) + 1}. ` : '- '
      this.replaceText(`\n${item[1]}${sign}`, start, end)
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


for (const editor of document.querySelectorAll('house-md')) {
  document.addEventListener('selectionchange', () => reveal(editor.contentWrapper))
  floatToolbar(editor)
  pastes(editor)
  blockMenu(editor)
  openLinks(editor)
  backspaces(editor)
  sayWhenEmpty(editor)
}
