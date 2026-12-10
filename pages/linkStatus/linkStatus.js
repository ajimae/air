// the link card's page: shows the address, then says how big it is so its view can be fitted and placed.
// Measured at once: until it's placed its view isn't in the window, and draws no frames
const { ipcRenderer } = require('electron')
const card = document.getElementById('card')
ipcRenderer.on('linkStatusShow', function (e, { id, text, dark, max }) {
  document.documentElement.classList.toggle('dark', !!dark)
  document.documentElement.style.setProperty('--max', max + 'px')
  card.textContent = text
  const box = document.body.getBoundingClientRect()
  const c = card.getBoundingClientRect()
  ipcRenderer.send('linkStatusSize', { id, width: Math.ceil(box.width), height: Math.ceil(box.height), card: { x: c.left, y: c.top, width: c.width, height: c.height } })
})
ipcRenderer.on('linkStatusPlaced', function () {
  card.classList.add('shown')
})
ipcRenderer.on('linkStatusHide', function () {
  card.classList.remove('shown')
})
