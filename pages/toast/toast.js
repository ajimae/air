// the toast's page: shows the line, says how big it is so its view can be fitted, and passes a click on
const { ipcRenderer } = require('electron')
const card = document.getElementById('card')
const text = document.getElementById('text')
const action = document.getElementById('action')
let current = null

ipcRenderer.on('toastShow', function (e, data) {
  current = data.id
  document.documentElement.classList.toggle('dark', !!data.dark)
  document.documentElement.style.setProperty('--max', data.max + 'px')
  text.textContent = data.text
  action.textContent = data.action || ''
  card.classList.toggle('clickable', !!data.action)
  const box = document.body.getBoundingClientRect()
  const c = card.getBoundingClientRect()
  ipcRenderer.send('toastSize', { id: data.id, width: Math.ceil(box.width), height: Math.ceil(box.height), card: { x: c.left, y: c.top, width: c.width, height: c.height } })
})
ipcRenderer.on('toastPlaced', function () {
  // from the next frame, so it comes into focus rather than appearing
  requestAnimationFrame(() => card.classList.add('shown'))
})
ipcRenderer.on('toastHide', function () {
  card.classList.remove('shown')
})
// held while the pointer is on it, so there's time to click Show in Finder
card.addEventListener('mouseenter', () => ipcRenderer.send('toastHold', true))
card.addEventListener('mouseleave', () => ipcRenderer.send('toastHold', false))
card.addEventListener('click', function () {
  if (card.classList.contains('clickable')) ipcRenderer.send('toastClick', current)
})
