// the tooltip's page: shows its text, then says how big it is so its view can be fitted and placed. Measured
// at once, not on the next frame: until it's placed its view isn't in the window, and draws no frames
const { ipcRenderer } = require('electron')
const tip = document.getElementById('tip')
ipcRenderer.on('tooltipShow', function (e, { id, text, dark }) {
  document.documentElement.classList.toggle('dark', !!dark)
  tip.classList.remove('shown')
  tip.textContent = text
  const box = document.body.getBoundingClientRect()
  const t = tip.getBoundingClientRect()
  ipcRenderer.send('tooltipSize', { id, width: Math.ceil(box.width), height: Math.ceil(box.height), tip: { x: t.left, y: t.top, width: t.width, height: t.height } })
})
// placed: it eases in
ipcRenderer.on('tooltipPlaced', function () {
  void tip.offsetWidth
  tip.classList.add('shown')
})
