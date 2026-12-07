/*
Renaming a task (from its menu): a small sheet with the task's name, selected so typing replaces it and
Return keeps it. Cancel, Esc or a click outside leaves it as it was. Emptied, the task has no name of its
own again and goes back to the numbered name that follows its place.

(A new task is named in the tabs' own place instead: js/tasks/newTaskInline.js.)
*/

const webviews = require('webviews.js')
const modalMode = require('modalMode.js')

let sheet = null
let field = null
let onDone = null

function build () {
  sheet = document.createElement('form')
  sheet.id = 'new-task-dialog'
  sheet.className = 'name-sheet'
  sheet.hidden = true
  sheet.setAttribute('role', 'dialog')
  sheet.setAttribute('aria-modal', 'true')

  const title = document.createElement('h2')
  title.className = 'name-sheet-title'
  title.textContent = l('renameTaskTitle')
  title.id = 'new-task-dialog-title'
  sheet.setAttribute('aria-labelledby', title.id)

  field = document.createElement('input')
  field.className = 'name-sheet-field'
  field.type = 'text'
  field.spellcheck = false
  field.setAttribute('aria-label', title.textContent)

  const row = document.createElement('div')
  row.className = 'name-sheet-row'
  row.append(field)

  const buttons = document.createElement('div')
  buttons.className = 'name-sheet-buttons'
  const cancel = document.createElement('button')
  cancel.type = 'button'
  cancel.className = 'name-sheet-button'
  cancel.textContent = l('newTaskDialogCancel')
  cancel.addEventListener('click', () => close(false))
  const confirm = document.createElement('button')
  confirm.type = 'submit'
  confirm.className = 'name-sheet-button primary'
  confirm.textContent = l('renameTaskConfirm')
  buttons.append(cancel, confirm)

  sheet.append(title, row, buttons)

  sheet.addEventListener('submit', function (e) {
    e.preventDefault()
    close(true)
  })
  // Esc, typed in the sheet
  sheet.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      e.preventDefault()
      close(false)
    }
  })

  document.body.appendChild(sheet)
}

function close (confirmed) {
  if (!sheet || sheet.hidden) {
    return
  }
  sheet.hidden = true
  document.body.classList.remove('renaming-task')
  modalMode.toggle(false)
  webviews.releaseBackdrop('newTaskDialog')

  const done = onDone
  onDone = null
  if (confirmed && done) {
    // emptied: no name of its own again
    done(field.value.trim() || null)
  }
}

module.exports = {
  // a task's new name: then(name), null when emptied
  openRename: function (currentName, then) {
    if (!sheet) {
      build()
    }
    if (!sheet.hidden) {
      return
    }
    onDone = then
    field.value = currentName

    // a click outside, or Esc from anywhere
    modalMode.toggle(true, { onDismiss: () => close(false) })
    // over a page, the page is set aside (as for Mini's other dialogs)
    webviews.requestBackdrop('newTaskDialog')

    sheet.hidden = false
    // folded tabs brought out stay out while it's open (js/sidebar.js, watchPointer)
    document.body.classList.add('renaming-task')
    // the keyboard comes to the browser's own page, then to the name, selected so typing replaces it
    require('electron').ipcRenderer.send('focusMainWebContents')
    field.focus()
    field.select()
  }
}
