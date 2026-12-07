/*
The toast's own page: shows what it's given (main/permissionToast.js): an icon, a line of text, and its
buttons. Two of them sit in the pill beside the text, as a site's camera request; more (screen sharing:
Don't allow, Share a Screen, Share a Window) go on a row under the text. It says how big it is so its view
can be fitted to it, and sends back which button was pressed.
*/
const { ipcRenderer } = require('electron')

const kindIcons = {
  camera: '<path d="M2 11C2 7.7 2 6.05 3.03 5.03C4.05 4 5.7 4 9 4H10C13.3 4 14.95 4 15.97 5.03C17 6.05 17 7.7 17 11V13C17 16.3 17 17.95 15.97 18.97C14.95 20 13.3 20 10 20H9C5.7 20 4.05 20 3.03 18.97C2 17.95 2 16.3 2 13V11Z"/><path d="M17 8.91L17.13 8.8C19.24 7.06 20.3 6.18 21.15 6.6C22 7.03 22 8.42 22 11.22V12.78C22 15.58 22 16.97 21.15 17.4C20.3 17.82 19.24 16.94 17.13 15.2L17 15.09"/><circle cx="11.5" cy="9.5" r="1.5"/>',
  microphone: '<path d="M7 6.5C7 4.01 9.01 2 11.5 2C13.99 2 16 4.01 16 6.5V11.5C16 13.99 13.99 16 11.5 16C9.01 16 7 13.99 7 11.5V6.5Z"/><path d="M11.5 19H11.08C7.57 19 4.58 16.46 4 13M11.5 19H11.92C15.43 19 18.42 16.46 19 13M11.5 19V22"/>',
  location: '<path d="M13.62 21.37C13.18 21.77 12.6 22 12 22C11.4 22 10.82 21.77 10.38 21.37C6.41 17.63 1.09 13.45 3.69 7.38C5.09 4.1 8.46 2 12 2C15.54 2 18.91 4.1 20.32 7.38C22.91 13.44 17.6 17.64 13.62 21.37Z"/><path d="M15.5 11C15.5 12.93 13.93 14.5 12 14.5C10.07 14.5 8.5 12.93 8.5 11C8.5 9.07 10.07 7.5 12 7.5C13.93 7.5 15.5 9.07 15.5 11Z"/>',
  notifications: '<path d="M15.5 18C15.5 19.93 13.93 21.5 12 21.5C10.07 21.5 8.5 19.93 8.5 18"/><path d="M19.23 18H4.77C3.79 18 3 17.21 3 16.23C3 15.76 3.19 15.31 3.52 14.98L4.12 14.38C4.68 13.81 5 13.05 5 12.26V9.5C5 5.63 8.13 2.5 12 2.5C15.87 2.5 19 5.63 19 9.5V12.26C19 13.05 19.32 13.81 19.88 14.38L20.48 14.98C20.81 15.31 21 15.76 21 16.23C21 17.21 20.21 18 19.23 18Z"/>',
  screen: '<path d="M14 21H16M14 21C13.17 21 12.5 20.33 12.5 19.5V17L12 17M14 21H10M10 21H8M10 21C10.83 21 11.5 20.33 11.5 19.5V17L12 17M12 17V21"/><path d="M16 3H8C5.17 3 3.76 3 2.88 3.88C2 4.76 2 6.17 2 9V11C2 13.83 2 15.24 2.88 16.12C3.76 17 5.17 17 8 17H16C18.83 17 20.24 17 21.12 16.12C22 15.24 22 13.83 22 11V9C22 6.17 22 4.76 21.12 3.88C20.24 3 18.83 3 16 3Z"/>'
}

const toast = document.getElementById('toast')
const actionsRow = document.getElementById('toast-actions')
let current = null

function reportSize () {
  requestAnimationFrame(function () {
    const box = document.body.getBoundingClientRect()
    ipcRenderer.send('permissionToastSize', { width: Math.ceil(box.width), height: Math.ceil(box.height) })
  })
}

ipcRenderer.on('permissionToastShow', function (e, data) {
  const same = current && current.key === data.key
  current = data
  document.documentElement.classList.toggle('dark', !!data.dark)
  document.getElementById('toast-icons').innerHTML = (data.icons || []).map(k => '<svg viewBox="0 0 24 24">' + (kindIcons[k] || '') + '</svg>').join('')
  document.getElementById('toast-text').textContent = data.text
  actionsRow.replaceChildren()
  ;(data.actions || []).forEach(function (action) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'toast-button ' + (action.style || '')
    button.textContent = action.label
    button.addEventListener('click', () => answer(action.id))
    actionsRow.appendChild(button)
  })
  // more than a pill's worth of buttons: a card, the buttons on their own row
  toast.classList.toggle('stacked', (data.actions || []).length > 2)
  toast.classList.remove('leaving')
  if (!same) {
    toast.hidden = true
    void toast.offsetWidth
  }
  toast.hidden = false
  reportSize()
})

function answer (action) {
  if (!current) {
    return
  }
  const key = current.key
  const cancel = (current.actions || []).find(a => a.cancel)
  current = null
  toast.classList.add('leaving')
  setTimeout(function () {
    ipcRenderer.send('permissionToastAnswer', { key: key, action: action || (cancel && cancel.id) })
  }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 150)
}

document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') {
    answer(null)
  }
})
