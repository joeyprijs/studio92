/*
** ---------------------
** Title: order.js
** Description: Where folders and entries are, by dragging them in the
**              admin, or with the keyboard (admin.js brings it in)
** ---------------------
*/
const state = document.querySelector('[data-state]') // where the bar says what went wrong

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
        `Not moved to ${row.firstChild.textContent.trim()}: change its folder in its form to see why`)
      return
    }

    const beside = folders.filter(each => parentOf(each) === parentOf(row) && each !== dragged)
    const to     = beside.indexOf(row) + (where === 'after' ? 1 : 0)

    const back = location.pathname + location.search
    send('/admin/folder/move', { path: dragged.dataset.folder, to, back }, 'Not moved')
  })

  row.addEventListener('dragend', () => { dragged = null })
}
