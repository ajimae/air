/*
A line at the foot of the page that says one thing and leaves, as Search's announcement (ContentView.swift): a
download starting ("Downloading report.pdf"), saved ("Saved report.pdf", with Show in Finder: clicked, the file is
shown there), or failed. In pages/toast, a view of its own over the page, just the card's size and room for its
shadow, centred at the bottom of the page on screen; gone after a moment and a half, or four seconds when there's a
file to show. A new one takes the words of one still up.
*/
const miniToast = {
  views: new Map(), // win -> { view, ready, current: { id, text, file }, timer, shown, removing }
  nextId: 1,
  GAP: 30, // the card's distance from the page's foot, as Search's

  entry: function (win) {
    return windowOverlay(miniToast.views, win, 'toast', { current: null, timer: null, shown: false, removing: null })
  },

  // where the page is: the one on screen in the window (a small window's own, under its bar), else the whole of it
  pageBounds: function (win) {
    const small = miniSmallWindow.ofWindow(win)
    if (small && !small.view.webContents.isDestroyed()) return small.view.getBounds()
    const state = windows.openWindows.some(w => w.win === win) ? windows.getState(win) : null
    const view = state && viewMap[state.selectedView]
    if (view && win.getContentView().children.includes(view)) return view.getBounds()
    const b = win.getContentBounds()
    return { x: 0, y: 0, width: b.width, height: b.height }
  },

  show: async function (win, text, file) {
    if (!win || win.isDestroyed() || !text) return
    const entry = miniToast.entry(win)
    const id = miniToast.nextId++
    entry.current = { id, text, file: file || null }
    clearTimeout(entry.timer)
    clearTimeout(entry.removing)
    await entry.ready
    if (!entry.current || entry.current.id !== id || entry.view.webContents.isDestroyed()) return
    const page = miniToast.pageBounds(win)
    const reveal = process.platform === 'darwin' ? l('ssCustomFiltersReveal') : l('ssCustomFiltersRevealFolder')
    entry.view.webContents.send('toastShow', {
      id,
      text,
      action: file ? reveal : '',
      dark: nativeTheme.shouldUseDarkColors,
      max: Math.max(160, Math.min(560, page.width - 40))
    })
    entry.timer = setTimeout(() => miniToast.hide(win, id), file ? 4000 : 1700)
  },

  // the page has measured itself: centred at the foot of the page
  place: function (win, size) {
    const entry = miniToast.views.get(win)
    if (!entry || !entry.current || entry.current.id !== size.id || win.isDestroyed()) return
    const page = miniToast.pageBounds(win)
    const cardX = page.x + (page.width - size.card.width) / 2
    const cardY = page.y + page.height - miniToast.GAP - size.card.height
    entry.view.setBounds({
      x: Math.round(cardX - size.card.x),
      y: Math.round(cardY - size.card.y),
      width: size.width,
      height: size.height
    })
    // on top: added again, it goes above the page
    win.getContentView().addChildView(entry.view)
    entry.shown = true
    entry.view.webContents.send('toastPlaced')
  },

  /*
  Kept on top while it's up: a page shown, or the browser raised over the pages (a download opening in a tab that
  then goes, the address field), goes above whatever was there, and the toast was left under it, its Show in
  Finder clicked through to the page (main/viewManager.js calls this).
  */
  raise: function (win) {
    const entry = miniToast.views.get(win)
    if (!entry || !entry.shown || win.isDestroyed() || entry.view.webContents.isDestroyed()) return
    const children = win.getContentView().children
    if (children[children.length - 1] !== entry.view) win.getContentView().addChildView(entry.view)
  },

  // held while the pointer is on it (to reach Show in Finder), and gone a moment after it leaves
  hold: function (win, held) {
    const entry = miniToast.views.get(win)
    if (!entry || !entry.current) return
    clearTimeout(entry.timer)
    if (!held) {
      const id = entry.current.id
      entry.timer = setTimeout(() => miniToast.hide(win, id), 1200)
    }
  },

  hide: function (win, id) {
    const entry = miniToast.views.get(win)
    if (!entry || !entry.current || (id && entry.current.id !== id)) return
    entry.current = null
    clearTimeout(entry.timer)
    if (!entry.shown || entry.view.webContents.isDestroyed()) return
    entry.view.webContents.send('toastHide')
    // once it's out of focus (pages/toast/toast.css), unless another came meanwhile
    entry.removing = setTimeout(function () {
      if (entry.current || win.isDestroyed()) return
      entry.shown = false
      try { win.getContentView().removeChildView(entry.view) } catch (e) {}
    }, 260)
  }
}

ipc.on('toastSize', function (e, size) {
  for (const [win, entry] of miniToast.views) {
    if (entry.view.webContents === e.sender) {
      if (size && size.card) miniToast.place(win, size)
      return
    }
  }
})

ipc.on('toastHold', function (e, held) {
  for (const [win, entry] of miniToast.views) {
    if (entry.view.webContents === e.sender) {
      miniToast.hold(win, !!held)
      return
    }
  }
})

ipc.on('toastClick', function (e, id) {
  for (const [win, entry] of miniToast.views) {
    if (entry.view.webContents === e.sender) {
      const file = entry.current && entry.current.id === id && entry.current.file
      if (file) revealFile(file)
      miniToast.hide(win)
      return
    }
  }
})
