/*
Passes a context menu template to the main process (where the menu is created)
and listens for click events on it.
*/

var menuCallbacks = {}

var nextMenuId = 0

// options.positioningItem (macOS): the index of the item to put at x, y, as a pop-up button's menu
// opens with the chosen item over the button; options.onClose: called once the menu is put away (after
// the choice made from it, if any)
var closeCallbacks = {}
var openMenus = new Set()
function open (menuTemplate, x, y, options = {}) {
  nextMenuId++
  menuCallbacks[nextMenuId] = {}
  if (options.onClose) {
    closeCallbacks[nextMenuId] = options.onClose
  }
  // while one is open, folded tabs brought out stay out (js/sidebar.js, watchPointer): the pointer on a
  // menu is off them
  openMenus.add(nextMenuId)
  document.body.classList.add('menu-live')
  var nextItemId = 0
  function prepareToSend (menuPart) {
    if (menuPart instanceof Array) {
      return menuPart.map(item => prepareToSend(item))
    } else {
      if (menuPart.submenu) {
        menuPart.submenu = prepareToSend(menuPart.submenu)
      }
      if (typeof menuPart.click === 'function') {
        menuCallbacks[nextMenuId][nextItemId] = menuPart.click
        menuPart.click = nextItemId
        nextItemId++
      }
      return menuPart
    }
  }

  ipc.send('open-context-menu', {
    id: nextMenuId,
    template: prepareToSend(menuTemplate),
    x,
    y,
    positioningItem: options.positioningItem
  })
}

ipc.on('context-menu-item-selected', function (e, data) {
  // a choice from a menu that's already been put away does nothing, rather than throwing
  const callback = menuCallbacks[data.menuId] && menuCallbacks[data.menuId][data.itemId]
  if (callback) {
    callback()
  }
})

ipc.on('context-menu-will-close', function (e, data) {
  // delay close event until after selected event has been received
  setTimeout(function () {
    delete menuCallbacks[data.menuId]
    openMenus.delete(data.menuId)
    if (!openMenus.size) document.body.classList.remove('menu-live')
    const onClose = closeCallbacks[data.menuId]
    delete closeCallbacks[data.menuId]
    if (onClose) {
      onClose()
    }
  }, 16)
})

module.exports = { open }
