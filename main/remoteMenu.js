/*
An item's icon, a PNG data URL: Mini's own (js/util/menuIcon.js) drawn at twice the size, so it's shown at
half and sharp on a Retina screen, and as a template image macOS tints to suit the menu; a site's own icon
(iconTemplate: false) keeps its colours.
*/
function menuItemIcon (item) {
  const template = item.iconTemplate !== false
  delete item.iconTemplate
  if (typeof item.icon !== 'string' || !item.icon.startsWith('data:image/png')) {
    delete item.icon
    return
  }
  let image = nativeImage.createFromDataURL(item.icon)
  const size = image.getSize()
  if (size.width >= 32) {
    image = nativeImage.createFromBuffer(image.resize({ width: 32, height: 32, quality: 'best' }).toPNG(), { scaleFactor: 2 })
  } else {
    image = image.resize({ width: 16, height: 16, quality: 'best' })
  }
  image.setTemplateImage(template)
  item.icon = image
}

// an item's click, sent back to the browser UI that asked for the menu (js/remoteMenuRenderer.js)
function wireClick (item, e, menuId) {
  if (item.click === undefined || item.click === null) {
    return
  }
  var itemId = item.click
  item.click = function () {
    e.sender.send('context-menu-item-selected', { menuId: menuId, itemId: itemId })
  }
}

/*
The menus open now. A menu open on screen runs an event loop of its own until it's closed, and a quit
asked for meanwhile (from a script, at shutdown, from another window) waits on it: the window would close
and Mini stay running, behind no window. They're closed first.
*/
const openMenus = new Set()
app.on('before-quit', function () {
  openMenus.forEach(function (menu) {
    try { menu.closePopup() } catch (e) {}
  })
  openMenus.clear()
})

ipc.on('open-context-menu', function (e, data) {
  var menu = new Menu()

  data.template.forEach(function (section) {
    section.forEach(function (item) {
      // every level: a submenu's items, and theirs (Site Permissions > Camera > Allow)
      ;(function wire (entry) {
        wireClick(entry, e, data.id)
        menuItemIcon(entry)
        if (entry.submenu) {
          entry.submenu.forEach(wire)
        }
      })(item)
      // one item that can't be made (an icon macOS won't take, say) leaves the rest of the menu working
      try {
        menu.append(new MenuItem(item))
      } catch (err) {
        console.warn('menu item skipped', item.label, err)
      }
    })
    menu.append(new MenuItem({ type: 'separator' }))
  })
  menu.on('menu-will-close', function () {
    openMenus.delete(menu)
    if (!e.sender.isDestroyed()) {
      e.sender.send('context-menu-will-close', { menuId: data.id })
    }
  })
  openMenus.add(menu)
  menu.popup({ x: data.x, y: data.y, positioningItem: data.positioningItem })
})

/*
Sites' own icons for a menu (the bookmarks menu, js/navbar/bookmarksMenu.js): fetched as the pages fetch
them (their session, so from the cache mostly), and handed over as they are, as data URLs: the browser UI
draws them (ICO and SVG too, which a nativeImage can't read) into the PNGs the menu takes. One that can't
be had in a moment is null, and the menu shows the globe instead. Kept for as long as Mini runs.
*/
const menuFavicons = new Map() // icon URL -> Promise of a data URL, or null

function menuFavicon (url) {
  if (menuFavicons.has(url)) {
    return menuFavicons.get(url)
  }
  const found = (async function () {
    if (url.startsWith('data:image/')) {
      return url
    }
    if (!/^https?:/.test(url)) {
      return null
    }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 2500)
    try {
      const response = await session.fromPartition('persist:webcontent').fetch(url, { signal: controller.signal })
      const type = (response.headers.get('content-type') || '').split(';')[0].trim()
      const bytes = Buffer.from(await response.arrayBuffer())
      // an icon, and a small one (not a page saying there's none)
      if (!response.ok || !/^image\//.test(type) || bytes.length === 0 || bytes.length > 256 * 1024) {
        return null
      }
      return 'data:' + type + ';base64,' + bytes.toString('base64')
    } catch (e) {
      return null
    } finally {
      clearTimeout(timer)
    }
  })()
  menuFavicons.set(url, found)
  // one that failed may be had another time
  found.then(result => { if (!result) menuFavicons.delete(url) })
  return found
}

ipc.handle('menuFavicons', function (e, urls) {
  return Promise.all((urls || []).slice(0, 60).map(url => url ? menuFavicon(url) : null))
})

/*
Share… (the tab's menu, the site's menu: js/navbar/tabContextMenu.js, js/navbar/siteMenu.js), as Search's:
macOS's own share menu for the page's address, where the pointer is. Nothing elsewhere: there's no such
menu on Windows or Linux, and those items aren't offered there.
*/
ipc.on('shareURL', function (e, data) {
  if (process.platform !== 'darwin' || !electron.ShareMenu || !data || typeof data.url !== 'string') {
    return
  }
  const win = windows.windowFromContents(e.sender)?.win
  if (!win) {
    return
  }
  const menu = new electron.ShareMenu({ urls: [data.url] })
  const at = Number.isFinite(data.x) && Number.isFinite(data.y) ? { x: Math.round(data.x), y: Math.round(data.y) } : {}
  menu.popup(Object.assign({ window: win }, at))
})
