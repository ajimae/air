/*
A tab carried out of the column onto a page splits it, as in Search (Sources/Search/TabDrag.swift,
SplitView.swift: SplitDropHint, SplitDropMark, SplitDropPreview).

Over a page it could split, its two sides show as the places that would: a band down either side, two
fifths of the page's width and no narrower than 120px, tinted and outlined so it shows on any page. Once
the hand comes to rest in a band (moved less than 6px in 90ms), the split it would make is shown: each
page as it would stand, the carried one marked. Let go there and the tab goes beside that page, on that
side; anywhere else, nothing splits. Esc puts it back.

While a tab is carried the browser is raised over the pages, see-through but for the column and what's
drawn here, so the hand is followed over them (the pages would otherwise take the pointer).
*/

const webviews = require('webviews.js')
const splitView = require('splitView.js')

const BAND = 120
const BAND_SHARE = 0.4
const SLACK = 20 // how far out of the band the hand goes before a shown split lets go
const SETTLE = 6
const STILL = 90 // ms

function bandFor (width) {
  return Math.min(width / 2, Math.max(BAND, width * BAND_SHARE))
}

const splitDrop = {
  source: null,
  layer: null,
  trail: [],
  recheck: null,
  over: null, // { id, frame }: the page under the hand that could be split with
  preview: null, // { id, onLeft }: the split shown
  last: null,

  ensureLayer: function () {
    if (!splitDrop.layer) {
      splitDrop.layer = document.createElement('div')
      splitDrop.layer.id = 'split-drop'
      splitDrop.layer.hidden = true
      document.body.appendChild(splitDrop.layer)
    }
    return splitDrop.layer
  },

  // the tab carried out of the column: the browser goes over the pages
  begin: function (tabId) {
    if (!splitView.enabled()) return
    splitDrop.source = String(tabId)
    splitDrop.trail = []
    splitDrop.over = null
    splitDrop.preview = null
    document.body.classList.add('tab-carrying')
    ipc.invoke('raiseBrowserUI', 'tabdrag')
    window.addEventListener('keydown', splitDrop.onKey, true)
  },

  onKey: function (e) {
    if (e.key === 'Escape' && splitDrop.source) {
      e.preventDefault()
      splitDrop.cancelled = true
      splitDrop.clear()
    }
  },

  // where the pages are, each with the tab shown in it
  pages: function () {
    const selected = tabs.getSelected()
    const split = splitView.active()
    const area = webviews.getViewBounds()
    if (split && splitView.fits(area.width, split.tabs.length)) {
      return splitView.frames(split, area).map(p => ({ id: p.id, frame: p.bounds }))
    }
    return [{ id: String(selected), frame: area }]
  },

  overColumn: function (x, y) {
    const el = document.elementFromPoint(x, y)
    return !!(el && el.closest('#navbar'))
  },

  /*
  The hand moved: true while it's over the pages (so the column doesn't move the tab a place meanwhile).
  */
  move: function (x, y) {
    if (!splitDrop.source) return false
    const now = performance.now()
    splitDrop.last = { x, y }
    splitDrop.trail.push({ x, y, at: now })
    splitDrop.trail = splitDrop.trail.filter(p => now - p.at <= 500)
    return splitDrop.look(x, y)
  },

  settled: function (x, y) {
    const now = performance.now()
    const recent = splitDrop.trail.filter(p => now - p.at <= STILL)
    if (!recent.length) return true
    return recent.every(p => Math.hypot(p.x - x, p.y - y) < SETTLE)
  },

  look: function (x, y) {
    clearTimeout(splitDrop.recheck)
    if (splitDrop.overColumn(x, y)) {
      splitDrop.show(null, null)
      return false
    }
    const page = splitDrop.pages().find(p => x >= p.frame.x && x <= p.frame.x + p.frame.width && y >= p.frame.y && y <= p.frame.y + p.frame.height)
    const joinable = page && splitView.canJoin(splitDrop.source, page.id)
    if (!joinable) {
      splitDrop.show(null, null)
      return !!page
    }
    // which side the hand would split, nil over the middle; the side shown keeps a little more room
    const band = bandFor(page.frame.width)
    const shown = splitDrop.preview && splitDrop.preview.id === page.id ? splitDrop.preview.onLeft : null
    let side = null
    if (x <= page.frame.x + band + (shown === true ? SLACK : 0)) side = 'left'
    else if (x >= page.frame.x + page.frame.width - band - (shown === false ? SLACK : 0)) side = 'right'

    if (!side) {
      splitDrop.show(page, null)
      return true
    }
    const wanted = { id: page.id, onLeft: side === 'left' }
    if (splitDrop.preview && splitDrop.preview.id === wanted.id && splitDrop.preview.onLeft === wanted.onLeft) {
      return true
    }
    if (!splitDrop.settled(x, y)) {
      // looked at again once it may have stopped: a hand at rest sends nothing more
      splitDrop.show(page, null)
      splitDrop.recheck = setTimeout(function () {
        if (splitDrop.source && splitDrop.last) splitDrop.look(splitDrop.last.x, splitDrop.last.y)
      }, STILL)
      return true
    }
    splitDrop.show(page, wanted)
    return true
  },

  /* ---- drawn over the pages ---- */

  show: function (page, preview) {
    const changed = (splitDrop.over && splitDrop.over.id) !== (page && page.id) ||
      JSON.stringify(splitDrop.preview) !== JSON.stringify(preview)
    splitDrop.over = page
    splitDrop.preview = preview
    if (!changed) return
    const layer = splitDrop.ensureLayer()
    layer.replaceChildren()
    layer.hidden = !page
    if (!page) return
    if (preview) {
      layer.appendChild(splitDrop.previewEl(preview))
    } else {
      layer.appendChild(splitDrop.hintEl(page))
    }
  },

  // the page's two sides, as the places that split it
  hintEl: function (page) {
    const f = page.frame
    const hint = document.createElement('div')
    hint.className = 'split-drop-hint'
    Object.assign(hint.style, { left: f.x + 'px', top: f.y + 'px', width: f.width + 'px', height: f.height + 'px' })
    const band = bandFor(f.width)
    ;['left', 'right'].forEach(function (side) {
      const edge = document.createElement('div')
      edge.className = 'split-drop-edge ' + side
      edge.style.width = band + 'px'
      const mark = splitDrop.mark(false)
      const label = mark.querySelector('.split-drop-label')
      label.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.89 3.89C5.28 2.5 7.52 2.5 12 2.5C16.48 2.5 18.72 2.5 20.11 3.89C21.5 5.28 21.5 7.52 21.5 12C21.5 16.48 21.5 18.72 20.11 20.11C18.72 21.5 16.48 21.5 12 21.5C7.52 21.5 5.28 21.5 3.89 20.11C2.5 18.72 2.5 16.48 2.5 12C2.5 7.52 2.5 5.28 3.89 3.89Z"/><path d="M12 2.5V21.5"/></svg>'
      edge.appendChild(mark)
      hint.appendChild(edge)
    })
    return hint
  },

  // a place a carried tab would go, seen on any page: an accent tint and outline, with a thin dark and
  // light rim round it that one or the other of shows against whatever the page is
  mark: function (emphasis) {
    const mark = document.createElement('div')
    mark.className = 'split-drop-mark' + (emphasis ? ' emphasis' : '')
    const label = document.createElement('span')
    label.className = 'split-drop-label'
    mark.appendChild(label)
    return mark
  },

  // each page as it would stand, the carried one marked; of a page alone, the two halves there would be
  previewEl: function (preview) {
    const area = webviews.getViewBounds()
    const target = splitView.splitFor(preview.id)
    const title = id => {
      const t = tabs.get(id)
      return (t && (t.title || t.url)) || l('newTabLabel')
    }
    const row = (target ? target.tabs : [preview.id]).filter(id => id !== splitDrop.source)
      .map(id => ({ title: title(id), carried: false }))
    let at = (target ? target.tabs.filter(id => id !== splitDrop.source) : [preview.id]).indexOf(preview.id)
    at = at === -1 ? row.length : (preview.onLeft ? at : at + 1)
    row.splice(Math.min(at, row.length), 0, { title: title(splitDrop.source), carried: true })

    const el = document.createElement('div')
    el.className = 'split-drop-preview'
    Object.assign(el.style, { left: area.x + 'px', top: area.y + 'px', width: area.width + 'px', height: area.height + 'px' })
    row.forEach(function (place) {
      const half = document.createElement('div')
      half.className = 'split-drop-half' + (place.carried ? ' carried' : '')
      if (place.carried) {
        const mark = splitDrop.mark(true)
        mark.querySelector('.split-drop-label').textContent = place.title
        half.appendChild(mark)
      } else {
        const name = document.createElement('span')
        name.className = 'split-drop-name'
        name.textContent = place.title
        half.appendChild(name)
      }
      el.appendChild(half)
    })
    return el
  },

  /*
  Let go: true if the tab went into a split (the column then leaves it where it was).
  */
  finish: function () {
    if (!splitDrop.source) return false
    const source = splitDrop.source
    const preview = splitDrop.preview
    const last = splitDrop.last
    // a split only where one was shown, and where the hand still is
    let drop = null
    if (preview && last && !splitDrop.overColumn(last.x, last.y)) {
      drop = preview
    }
    const overPages = !!(last && !splitDrop.overColumn(last.x, last.y))
    splitDrop.clear()
    if (drop) {
      // after this event: the column puts its tab back first
      setTimeout(() => splitView.pair(source, drop.id, drop.onLeft), 0)
      return true
    }
    // let go over a page without a split shown: nothing moves
    return overPages
  },

  clear: function () {
    clearTimeout(splitDrop.recheck)
    splitDrop.show(null, null)
    splitDrop.source = null
    splitDrop.trail = []
    splitDrop.last = null
    window.removeEventListener('keydown', splitDrop.onKey, true)
    ipc.invoke('lowerBrowserUI', 'tabdrag').then(function () {
      if (!splitDrop.source) document.body.classList.remove('tab-carrying')
    })
  },

  cancelled: false
}

module.exports = splitDrop
