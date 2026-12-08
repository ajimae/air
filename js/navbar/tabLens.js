/*
The tab you're on, gliding to the next one you pick, as Search's (Side.swift and TabBar.swift, LivePill and
LiveMatch: the live tab's ground, matched from row to row, moved with Motion.glide; LiquidTab.swift: the
same ground as a pane of glass, Settings › Appearance › Glass tab). Down either side, as icons only, and
across the top.

At rest, the tab you're on draws its own ground (css/tabBar.css, .tab-item.active::before), so a scroll,
a tab added, closed or carried, the column resized, all keep it where it belongs without anything here
following them. Picking another tab, the ground leaves the tab it was on and a lens, laid under the
rows, carries it to the new one, aiming every frame at where that tab is now (it may be scrolling into
sight); landed, the tab draws its own again. Picked again mid-way, it turns from where it is, at the
speed it has.

Grey, it's Search's glide: spring(response: 0.34, dampingFraction: 0.82). Glass, it's Search's lens: its
own spring (pull 320, damping 27: it overshoots a touch and settles), a little longer and narrower along
the way it goes the faster it goes, and, only while it moves and as much as it moves, a second pane over
the rows that bends the titles and icons it passes. Split pages and the icons-only column keep their
grey, as in Search. To another task it doesn't travel (the tabs there are new ones): it is simply there.
Under Reduce Motion it doesn't move at all.
*/
const settings = require('util/settings/settings.js')
const motion = require('util/motion.js')

const GREY = { pull: Math.pow(2 * Math.PI / 0.34, 2), damping: 4 * Math.PI * 0.82 / 0.34 } // Motion.glide
const GLASS = { pull: 320, damping: 27 } // LensMotion

const tabLens = {
  under: null, // the room under the rows, and the lens in it
  over: null, // the room over them, and the bending pane in it
  lens: null,
  bend: null,
  target: null, // the tab it's going to
  at: [0, 0, 0, 0], // midX, midY, width, height, in the window
  speed: [0, 0, 0, 0],
  frame: null,
  last: 0,
  glass: false,
  mapSize: '',

  reduced: function () {
    return motion.reduced()
  },
  glassOn: function () {
    return settings.get('glassTabs') === true
  },
  // where the glass goes: not a split's page, not the icons-only column (they keep the grey)
  glassFor: function (el) {
    return tabLens.glassOn() && !document.body.classList.contains('tabs-icons') && !el.classList.contains('split-member')
  },

  // the room the rows scroll in, in the window: the lens is held to it
  room: function () {
    const top = document.body.classList.contains('tabs-top')
    const el = top ? document.getElementById('tabs-inner') : document.getElementById('tabs')
    const r = el.getBoundingClientRect()
    return { left: r.left + el.clientLeft, top: r.top + el.clientTop, width: el.clientWidth, height: el.clientHeight }
  },

  rectOf: function (el) {
    const r = el.getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]
  },

  // the tab you're on is now `to`; `from` was (the tab's element, before the change)
  moved: function (from, to) {
    if (!to || !to.isConnected) return
    const moving = !!tabLens.frame
    // the first time, the bar out of sight, the tab gone, or Reduce Motion: it's simply there
    // nor into a split's tile, whose own ground would cover a lens under it
    if (!moving && (!from || from === to || !from.isConnected || tabLens.reduced() || !tabLens.visible(from) || to.classList.contains('split-member'))) {
      return
    }
    if (to.classList.contains('split-member')) {
      tabLens.stop()
      return
    }
    if (tabLens.target && tabLens.target !== to) tabLens.target.classList.remove('lens-landing')
    if (!moving) {
      tabLens.at = tabLens.rectOf(from)
      tabLens.speed = [0, 0, 0, 0]
    }
    tabLens.target = to
    tabLens.glass = tabLens.glassFor(to)
    to.classList.add('lens-landing')
    tabLens.ensure()
    tabLens.under.hidden = false
    tabLens.over.hidden = !tabLens.glass
    tabLens.lens.classList.toggle('glass', tabLens.glass)
    // its corners the tab's own
    const style = getComputedStyle(to)
    const radius = style.borderRadius
    const shape = style.cornerShape || ''
    tabLens.lens.style.borderRadius = radius
    tabLens.bend.style.borderRadius = radius
    tabLens.lens.style.cornerShape = shape
    tabLens.bend.style.cornerShape = shape
    document.body.classList.add('tab-lens-moving')
    if (!moving) {
      tabLens.last = 0
      tabLens.debt = 0
      tabLens.frame = requestAnimationFrame(tabLens.step)
    }
  },

  visible: function (el) {
    const r = el.getBoundingClientRect()
    const bar = document.getElementById('navbar').getBoundingClientRect()
    return r.width > 0 && r.height > 0 && bar.width > 0 && bar.height > 0 && getComputedStyle(document.getElementById('navbar')).display !== 'none'
  },

  ensure: function () {
    if (tabLens.under) return
    const navbar = document.getElementById('navbar')
    const tabsEl = document.getElementById('tabs')
    tabLens.under = document.createElement('div')
    tabLens.under.className = 'tab-lens-room under'
    tabLens.under.setAttribute('aria-hidden', 'true')
    tabLens.lens = document.createElement('div')
    tabLens.lens.className = 'tab-lens'
    tabLens.under.appendChild(tabLens.lens)
    tabLens.over = document.createElement('div')
    tabLens.over.className = 'tab-lens-room over'
    tabLens.over.setAttribute('aria-hidden', 'true')
    tabLens.bend = document.createElement('div')
    tabLens.bend.className = 'tab-lens-bend'
    tabLens.over.appendChild(tabLens.bend)
    // under the rows (before them), and over them (after)
    navbar.insertBefore(tabLens.under, tabsEl)
    tabsEl.after(tabLens.over)
  },

  step: function (now) {
    const to = tabLens.target
    if (!to || !to.isConnected) {
      tabLens.stop()
      return
    }
    const dt = tabLens.last === 0 ? 1 / 120 : Math.min(1 / 30, (now - tabLens.last) / 1000)
    tabLens.last = now
    const aim = tabLens.rectOf(to)
    const k = tabLens.glass ? GLASS : GREY
    // in fixed steps, whatever the screen's rate: the glass's as Search's clock ticks on a 120 Hz screen, the
    // grey's finer, for SwiftUI's spring, which is worked out exactly
    const tick = tabLens.glass ? 1 / 120 : 1 / 480
    tabLens.debt = (tabLens.debt || 0) + dt
    while (tabLens.debt >= tick) {
      tabLens.debt -= tick
      for (let i = 0; i < 4; i++) {
        const pulled = k.pull * (aim[i] - tabLens.at[i]) - k.damping * tabLens.speed[i]
        tabLens.speed[i] += pulled * tick
        tabLens.at[i] += tabLens.speed[i] * tick
      }
    }
    let resting = true
    for (let i = 0; i < 4; i++) {
      if (Math.abs(aim[i] - tabLens.at[i]) > 0.25 || Math.abs(tabLens.speed[i]) > 4) resting = false
    }
    if (resting) {
      tabLens.stop()
      return
    }
    tabLens.show()
    tabLens.frame = requestAnimationFrame(tabLens.step)
  },

  show: function () {
    const room = tabLens.room()
    const navbar = document.getElementById('navbar').getBoundingClientRect()
    // the rooms: where the rows are, in the bar
    ;[tabLens.under, tabLens.over].forEach(function (el) {
      el.style.left = Math.round((room.left - navbar.left) * (window.devicePixelRatio || 1)) / (window.devicePixelRatio || 1) + 'px'
      el.style.top = Math.round((room.top - navbar.top) * (window.devicePixelRatio || 1)) / (window.devicePixelRatio || 1) + 'px'
      el.style.width = room.width + 'px'
      el.style.height = room.height + 'px'
    })
    const [x, y, w, h] = tabLens.at
    const fast = Math.sqrt(tabLens.speed[0] * tabLens.speed[0] + tabLens.speed[1] * tabLens.speed[1])
    let sx = 1
    let sy = 1
    if (tabLens.glass) {
      // longer along the way it goes and narrower across it, the faster it goes
      const s = Math.min(0.12, fast / 10000)
      if (Math.abs(tabLens.speed[1]) >= Math.abs(tabLens.speed[0])) {
        sx = 1 - s * 0.6
        sy = 1 + s
      } else {
        sx = 1 + s
        sy = 1 - s * 0.6
      }
    }
    // on whole device pixels, so its 1px edge stays as sharp as the landed tab's: a fractional translate
    // smeared the edge over two pixel rows, and it travelled thicker and greyer than the tab's own
    const dpr = window.devicePixelRatio || 1
    const snap = function (v) { return Math.round(v * dpr) / dpr }
    const place = function (el) {
      el.style.width = snap(Math.max(0, w)) + 'px'
      el.style.height = snap(Math.max(0, h)) + 'px'
      el.style.transform = 'translate(' + snap(x - w / 2 - room.left) + 'px,' + snap(y - h / 2 - room.top) + 'px) scale(' + sx + ',' + sy + ')'
    }
    place(tabLens.lens)
    if (tabLens.glass) {
      place(tabLens.bend)
      tabLens.bend.style.opacity = Math.min(1, fast / 600)
      tabLens.bendMap(Math.round(w), Math.round(h))
    }
  },

  stop: function () {
    cancelAnimationFrame(tabLens.frame)
    tabLens.frame = null
    if (tabLens.target) tabLens.target.classList.remove('lens-landing')
    // the landed tab's own ground at once, not faded in under the lens going
    requestAnimationFrame(function () {
      if (!tabLens.frame) document.body.classList.remove('tab-lens-moving')
    })
    tabLens.target = null
    tabLens.speed = [0, 0, 0, 0]
    if (tabLens.under) {
      tabLens.under.hidden = true
      tabLens.over.hidden = true
    }
  },

  /*
  The bending pane's refraction: what's under it pushed in toward its middle near its edges, as a curved
  pane of glass bends what's behind it. A map of how far, and which way, drawn for the pane's size, read by
  an SVG displacement filter that the pane's backdrop-filter goes through.
  */
  bendMap: function (w, h) {
    if (w < 4 || h < 4) return
    const size = w + 'x' + h
    if (size === tabLens.mapSize) return
    tabLens.mapSize = size
    const radius = Math.min(9, h / 2, w / 2)
    const bezel = Math.min(8, h / 2)
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    const img = ctx.createImageData(w, h)
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        // the nearest edge of the rounded rectangle, and the way in from it
        const cx = Math.min(Math.max(px + 0.5, radius), w - radius)
        const cy = Math.min(Math.max(py + 0.5, radius), h - radius)
        const dx = px + 0.5 - cx
        const dy = py + 0.5 - cy
        let dist, nx, ny
        if (dx !== 0 || dy !== 0) {
          const len = Math.sqrt(dx * dx + dy * dy)
          dist = radius - len
          nx = -dx / len
          ny = -dy / len
        } else {
          const toL = px + 0.5
          const toR = w - px - 0.5
          const toT = py + 0.5
          const toB = h - py - 0.5
          dist = Math.min(toL, toR, toT, toB)
          nx = dist === toL ? 1 : dist === toR ? -1 : 0
          ny = nx !== 0 ? 0 : (dist === toT ? 1 : -1)
        }
        const f = dist < bezel ? Math.pow(1 - Math.max(0, dist) / bezel, 2) : 0
        const i = (py * w + px) * 4
        // sampled from further in: near its edges what's under it is drawn outward, as through a curved
        // pane; never from outside the pane, where there's nothing to bend (it showed as bright specks)
        img.data[i] = 128 + nx * f * 127
        img.data[i + 1] = 128 + ny * f * 127
        img.data[i + 2] = 128
        img.data[i + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    const map = document.getElementById('tab-lens-map')
    map.setAttribute('href', canvas.toDataURL())
    map.setAttribute('width', w)
    map.setAttribute('height', h)
    const filter = document.getElementById('tab-lens-filter')
    filter.setAttribute('width', w)
    filter.setAttribute('height', h)
  },

  initialize: function () {
    // the filter the bending pane looks through (bendMap fills its map)
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('width', '0')
    svg.setAttribute('height', '0')
    svg.setAttribute('aria-hidden', 'true')
    svg.style.position = 'absolute'
    svg.innerHTML = '<filter id="tab-lens-filter" x="0" y="0" width="1" height="1" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">' +
      '<feImage id="tab-lens-map" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="map" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter>'
    document.body.appendChild(svg)
    const apply = function () {
      document.body.classList.toggle('glass-tabs', tabLens.glassOn())
    }
    apply()
    settings.listen('glassTabs', apply)
    // another layout: whatever was moving is simply there
    settings.listen('tabLayout', () => tabLens.stop())
  }
}

module.exports = tabLens
