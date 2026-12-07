// the label's page: shows the site's name, then says how big it is so its view can be fitted and placed.
// Measured at once: until it's placed its view isn't in the window, and draws no frames
const { ipcRenderer } = require('electron')
const label = document.getElementById('label')
ipcRenderer.on('paneLabelShow', function (e, { key, text, dark }) {
  document.documentElement.classList.toggle('dark', !!dark)
  label.textContent = text
  const r = label.getBoundingClientRect()
  ipcRenderer.send('paneLabelSize', { key, width: Math.ceil(r.width), height: Math.ceil(r.height) })
})
ipcRenderer.on('paneLabelPlaced', function () {
  void label.offsetWidth
  label.classList.add('shown')
})
ipcRenderer.on('paneLabelHide', function () {
  label.classList.remove('shown')
})
