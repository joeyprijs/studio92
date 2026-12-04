/*
** ---------------------
** Title: admin.js
** Description: Small extras for the admin. The forms save without them;
**              only adding a picture needs this script.
** ---------------------
*/
const token = document.querySelector('meta[name="token"]').content

/*
** Pictures
** Description: Sends the chosen file to be saved next to the text, then
**              puts its name in a field or a Markdown picture in the text
** ---------------------
<input type="file" data-upload="notebook" data-fill="image">
<input type="file" data-upload="notebook" data-insert="body">
** ---------------------
*/
document.addEventListener('change', async event => {
  const input = event.target.closest('[data-upload]')
  const file  = input?.files[0]
  if (!file) return

  const response = await fetch(`/admin/upload?folder=${input.dataset.upload}&name=${encodeURIComponent(file.name)}`, {
    method: 'PUT',
    headers: { 'X-Token': token },
    body: file,
  })

  if (!response.ok) {
    input.closest('label').append(` (${await response.text()})`)
    return
  }

  const { name } = await response.json()
  const form     = input.closest('form')

  if (input.dataset.fill) form.elements[input.dataset.fill].value = name

  if (input.dataset.insert) {
    const text = form.elements[input.dataset.insert]
    text.setRangeText(`![](${name})\n`, text.selectionStart, text.selectionEnd, 'end')
    text.focus()
  }

  input.value = ''
})

/*
** Save with the keyboard
** Description: Cmd+S or Ctrl+S saves the form you are typing in
** ---------------------
*/
document.addEventListener('keydown', event => {
  if (!(event.metaKey || event.ctrlKey) || event.key !== 's') return

  const form = event.target.closest('form') || document.querySelector('.form form')
  if (!form) return

  event.preventDefault()
  form.requestSubmit()
})
