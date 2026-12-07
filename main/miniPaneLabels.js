/*
Whose page the other one is, in Split View, said on the page itself, as Search's (SplitView.swift, whose): on
a page of the split without the keys, its site's name ("www." dropped) in a quiet capsule at its top
right, while the pointer is over that page, or all the time while the tabs are folded away and nothing
else on screen says so. Not on an empty page, nor while the browser is over the pages (the address field,
a tab carried).

A view of its own for each, the capsule's size exactly, so it covers no more of the page than it shows.
*/
const miniPaneLabels = {
  views: new Map(), // win -> Map(page id -> { view, ready, text, shown, placed })
  MARGIN: 10,

  labelsOf: function (win) {
    let labels = miniPaneLabels.views.get(win)
    if (!labels) {
      labels = new Map()
      miniPaneLabels.views.set(win, labels)
      win.once('closed', function () {
        labels.forEach(entry => { try { entry.view.webContents.close() } catch (e) {} })
        miniPaneLabels.views.delete(win)
      })
    }
    return labels
  },

  entry: function (win, id) {
    const labels = miniPaneLabels.labelsOf(win)
    let entry = labels.get(id)
    if (entry && !entry.view.webContents.isDestroyed()) {
      return entry
    }
    entry = Object.assign(overlayView('paneLabel'), { text: null, shown: false })
    labels.set(id, entry)
    return entry
  },

  // the site's name for a page: its host, without "www."; nothing for an empty page or Mini's own
  siteOf: function (id) {
    const view = getView(id)
    if (!view || view.webContents.isDestroyed()) return ''
    try {
      const url = new URL(view.webContents.getURL())
      if (!/^https?:$/.test(url.protocol)) return ''
      return url.hostname.replace(/^www\./, '')
    } catch (e) {
      return ''
    }
  },

  hide: function (win, id, entry) {
    if (!entry.shown) return
    entry.shown = false
    entry.text = null
    if (!entry.view.webContents.isDestroyed()) entry.view.webContents.send('paneLabelHide')
    setTimeout(function () {
      if (!entry.shown && !win.isDestroyed()) {
        try { win.getContentView().removeChildView(entry.view) } catch (e) {}
      }
    }, 160)
  },

  refresh: async function (win) {
    if (!win || win.isDestroyed()) return
    const state = windows.getState(win)
    const panes = state.paneViews || []
    const focused = state.selectedView
    const controls = miniPaneControls.views.get(win)
    const hovered = controls ? controls.hovered : null
    const on = settings.get('splitView') !== false && !state.uiRaised && panes.length > 1
    const wanted = new Map()
    if (on) {
      panes.forEach(function (id) {
        if (id === focused) return
        if (!(state.tabsFolded || id === hovered)) return
        const view = getView(id)
        if (!view || !win.getContentView().children.includes(view)) return
        const site = miniPaneLabels.siteOf(id)
        if (site) wanted.set(id, site)
      })
    }
    const labels = miniPaneLabels.labelsOf(win)
    labels.forEach(function (entry, id) {
      if (!wanted.has(id)) miniPaneLabels.hide(win, id, entry)
    })
    for (const [id, site] of wanted) {
      const entry = miniPaneLabels.entry(win, id)
      await entry.ready
      if (entry.view.webContents.isDestroyed() || win.isDestroyed()) continue
      if (entry.shown && entry.text === site) {
        // already up: kept at its page's corner, wherever that is now
        miniPaneLabels.place(win, id, entry)
        continue
      }
      entry.text = site
      entry.shown = true
      entry.view.webContents.send('paneLabelShow', { key: id, text: site, dark: nativeTheme.shouldUseDarkColors })
    }
  },

  // at its page's top right, `MARGIN` in from the corner, the topmost view
  place: function (win, id, entry, size) {
    if (size) entry.size = size
    const view = getView(id)
    if (!view || !entry.size || win.isDestroyed()) return
    const page = view.getBounds()
    entry.view.setBounds({
      x: Math.round(page.x + page.width - miniPaneLabels.MARGIN - entry.size.width),
      y: Math.round(page.y + miniPaneLabels.MARGIN),
      width: entry.size.width,
      height: entry.size.height
    })
    win.getContentView().addChildView(entry.view)
  }
}

// the label has measured itself: fitted and placed, then it fades in
ipc.on('paneLabelSize', function (e, size) {
  if (!size || typeof size.key !== 'string') return
  for (const [win, labels] of miniPaneLabels.views) {
    const entry = labels.get(size.key)
    if (entry && entry.view.webContents === e.sender) {
      if (!entry.shown) return
      miniPaneLabels.place(win, size.key, entry, { width: Math.min(260, Math.max(1, size.width | 0)), height: Math.min(40, Math.max(1, size.height | 0)) })
      e.sender.send('paneLabelPlaced')
      return
    }
  }
})

// the tabs folded away or back (js/sidebar.js): the labels are up all the time while they're away
ipc.on('tabsFolded', function (e, folded) {
  const win = windows.windowFromContents(e.sender)?.win
  if (!win) return
  windows.getState(win).tabsFolded = !!folded
  miniPaneLabels.refresh(win)
})
