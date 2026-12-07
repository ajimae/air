/*
Settings > Appearance > Window > Loading line along the page's top: a thin line across the top of the
page while it loads, growing as it goes (main/pageChrome.js draws it, above the page). Only for the tab
on screen; not while something is over the page (the address field, the tabs peeking out).
*/

const { ipcRenderer } = require('electron')
const webviews = require('webviews.js')
const settings = require('util/settings/settings.js')

const height = 2

let enabled = false
let loadingTab = null // the tab whose load is shown
let progress = 0
let timer = null
let color = '#0a84ff'

// the system's accent colour, as the line's
function accentColor () {
  try {
    const probe = document.createElement('span')
    probe.style.color = 'AccentColor'
    document.body.appendChild(probe)
    const value = getComputedStyle(probe).color
    probe.remove()
    // as #rrggbb: what the main process's plain view takes for its colour
    const parts = (value.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number)
    if (parts.length < 3 || parts.every(p => p === 0)) {
      return '#0a84ff'
    }
    return '#' + parts.map(p => Math.round(p).toString(16).padStart(2, '0')).join('')
  } catch (e) {
    return '#0a84ff'
  }
}

function covered () {
  return webviews.backdropRequests.length > 0 || document.body.classList.contains('sidebar-peek')
}

function draw () {
  if (!enabled || loadingTab === null || loadingTab !== tabs.getSelected() || progress <= 0 || covered()) {
    ipcRenderer.send('loadingLine', null)
    return
  }
  const page = webviews.getViewBounds()
  // as a card, the page's corners are rounded: the line starts and ends inside them
  const inset = document.body.classList.contains('page-card') ? 8 : 0
  const room = page.width - inset * 2
  ipcRenderer.send('loadingLine', {
    color: color,
    bounds: { x: page.x + inset, y: page.y, width: Math.max(2, Math.round(room * progress)), height: height }
  })
}

function start (tabId) {
  clearInterval(timer)
  loadingTab = tabId
  progress = 0.08
  draw()
  // it grows quickly at first, then ever more slowly, never quite arriving until the page has loaded
  timer = setInterval(function () {
    progress += (0.9 - progress) * 0.06
    draw()
  }, 50)
}

function finish (tabId) {
  if (tabId !== loadingTab) {
    return
  }
  clearInterval(timer)
  // the rest of the way, then gone
  progress = 1
  draw()
  timer = setTimeout(function () {
    progress = 0
    loadingTab = null
    draw()
  }, 220)
}

function initialize () {
  color = accentColor()
  settings.listen('loadingLine', function (value) {
    enabled = value === true
    draw()
  })
  webviews.bindEvent('did-start-loading', function (tabId) {
    if (tabId === tabs.getSelected()) {
      start(tabId)
    }
  })
  webviews.bindEvent('did-stop-loading', finish)
  // another tab: its own load, if it's loading, else none
  tasks.on('tab-selected', function (id) {
    const tab = tabs.get(id)
    if (tab && tab.url && tab.loaded === false) {
      start(id)
    } else {
      clearInterval(timer)
      progress = 0
      loadingTab = null
      draw()
    }
  })
  // the page moving (the tabs shown or hidden, the window resized): the line goes with it
  const resize = webviews.resize
  webviews.resize = function () {
    const result = resize.apply(this, arguments)
    if (loadingTab !== null) {
      draw()
    }
    return result
  }
  window.addEventListener('themechange', () => { color = accentColor(); draw() })
}

module.exports = { initialize }
