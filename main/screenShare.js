/*
Screen sharing, as Search asks about it: a site calling getDisplayMedia (a call's "share screen") gets a
toast over its page, "talk.brave.com wants to share your screen", with Don't allow, Share a Screen and
Share a Window (main/permissionToast.js draws it). A screen is shared straight away when there's one (a
menu of them when there are more); a window is picked from a menu of the open ones, with their apps'
icons. Closing the tab or leaving the page refuses it.

macOS asks once, the first time, whether Mini may record the screen (System Settings > Privacy & Security
> Screen & System Audio Recording).
*/
const screenShare = {
  pending: new Map(), // key -> { callback, webContents, win, host }
  nextId: 1,
  handle: function (request, callback) {
    const frame = request.frame
    const contents = frame && webContents.fromFrame(frame)
    const view = contents && Object.values(viewMap).find(v => v.webContents === contents)
    const win = contents && getWindowFromViewContents(contents)
    if (!contents || !view || !win || !request.videoRequested) {
      callback(null)
      return
    }
    let host = ''
    try {
      host = new URL(contents.getURL()).hostname
    } catch (e) {}

    const key = 'screen:' + screenShare.nextId++
    const finish = function (streams) {
      if (!screenShare.pending.has(key)) {
        return
      }
      screenShare.pending.delete(key)
      contents.removeListener('did-start-navigation', onNavigate)
      contents.removeListener('destroyed', onGone)
      permissionToast.hide()
      try {
        callback(streams)
      } catch (e) {}
      // a question it stood in front of (the microphone, say) comes back
      sendIPCToWindow(win, 'permissionPromptRefresh')
    }
    // leaving the page, or closing it: no
    const onNavigate = function (e, url, isInPlace, isMainFrame) {
      if (isMainFrame && !isInPlace) {
        finish(null)
      }
    }
    const onGone = () => finish(null)
    contents.on('did-start-navigation', onNavigate)
    contents.once('destroyed', onGone)
    screenShare.pending.set(key, { finish, contents, win, view, host })

    permissionToast.show(win, {
      key: key,
      icons: ['screen'],
      text: l('screenShareWants').replace('%s', host),
      actions: [
        { id: 'deny', label: l('sitePermissionDontAllow'), cancel: true },
        { id: 'screen', label: l('screenShareScreen'), style: 'plain' },
        { id: 'window', label: l('screenShareWindow'), style: 'primary' }
      ],
      dark: nativeTheme.shouldUseDarkColors,
      page: view.getBounds()
    })
  },
  // a menu of what can be shared, under the toast; resolves with the one chosen, or null
  choose: function (pending, sources, label) {
    return new Promise(function (resolve) {
      let chosen = null
      const menu = Menu.buildFromTemplate([
        { label: label, enabled: false },
        { type: 'separator' }
      ].concat(sources.map(function (source) {
        const item = { label: source.label, click: () => { chosen = source.source } }
        if (source.icon && !source.icon.isEmpty()) {
          item.icon = source.icon.resize({ width: 16, height: 16 })
        }
        return item
      })))
      menu.on('menu-will-close', () => setTimeout(() => resolve(chosen), 0))
      const b = pending.view.getBounds()
      menu.popup({ window: pending.win, x: Math.round(b.x + b.width / 2 - 120), y: Math.round(b.y + b.height - 140) })
    })
  },
  answer: async function (key, action) {
    const pending = screenShare.pending.get(key)
    if (!pending) {
      return
    }
    if (action !== 'screen' && action !== 'window') {
      pending.finish(null)
      return
    }
    permissionToast.hide()
    let sources = []
    try {
      sources = await desktopCapturer.getSources({
        types: [action],
        fetchWindowIcons: action === 'window',
        thumbnailSize: { width: 0, height: 0 }
      })
    } catch (e) {
      console.warn('screen sharing: no sources', e)
    }
    if (action === 'window') {
      // not Mini's own windows, and none without a title (the system's own layers)
      const ownIds = BaseWindow.getAllWindows().map(w => w.getMediaSourceId ? w.getMediaSourceId() : null)
      sources = sources.filter(s => s.name && !ownIds.includes(s.id))
    }
    if (sources.length === 0) {
      // nothing to share: most often, macOS hasn't been given permission to record the screen yet
      pending.finish(null)
      return
    }
    let source = sources[0]
    if (sources.length > 1) {
      source = await screenShare.choose(pending, sources.map(s => ({
        source: s,
        label: action === 'window' ? s.name : s.name,
        icon: s.appIcon
      })), action === 'window' ? l('screenShareChooseWindow') : l('screenShareChooseScreen'))
    }
    pending.finish(source ? { video: source } : null)
  }
}

function registerScreenShare (ses) {
  ses.setDisplayMediaRequestHandler(screenShare.handle)
}

app.whenReady().then(function () {
  registerScreenShare(session.defaultSession)
})
app.on('session-created', function (ses) {
  registerScreenShare(ses)
})
