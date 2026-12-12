/*
The sidebar: the column on the left that holds the tabs.

- Its width can be changed by dragging its right edge, and is remembered.
- mod+S (or View > Toggle Sidebar) folds it away so the page gets the whole window.
- Its footer opens settings, and shows one tile per task when there is more than one.
*/

const webviews = require('webviews.js')
const keybindings = require('keybindings.js')
const settings = require('util/settings/settings.js')
const browserUI = require('browserUI.js')
const tabBar = require('navbar/tabBar.js')
const motion = require('util/motion.js')

const defaultWidth = 232
// tabs across the top: the bar's height (css/tabBar.css, body.tabs-top)
const topBarHeight = 36
// the column's top row, with the window's buttons (css/tabBar.css)
const sidebarTopRowHeight = 44
/*
With the tabs folded away, the page takes the whole window, edge to edge, as Search's does.
The page itself says when the pointer gets to its top or left edge (js/preload/default.js),
and the tabs come out over it: with them, the traffic lights and the place to drag the window by.
*/
// how long the pointer rests at the edge before the tabs come: a quarter of a second, at every edge, and the
// pointer must still be at it then (a quick pass over it brings nothing). The top edge is crossed on every trip
// to the menu bar; the sides on the way to the Dock or the window beside, so they wait as long as the top does.
const peekDelay = { side: 250, top: 250 }
// while the tabs are out: how often the pointer is looked at, how far around them still counts
// as on them (and how far past the window's edge), and how long it must be away before they go
const pointerCheckInterval = 100
const nearMargin = 12
const pastEdgeMargin = 40
const awayDelay = 300
// the tabs going away again (css/tabBar.css, peek-out)
const peekOutDuration = 150
/*
No narrower than 193px on a Mac, where the window's buttons share the top row with back, forward and
reload: narrower, back went under the green button. Elsewhere the window's buttons aren't in the column.
*/
const minWidth = window.platformType === 'mac' ? 193 : 176
const maxWidth = 440
// Icons only: a narrow column of the sites' icons, wide enough for the window's buttons above them
const iconsWidth = 48
// The page as a card (Settings > Appearance > Window): the room left round it
const cardMargin = 8
const cardRadius = 10

// the four ways the tabs can sit (Settings > Appearance > Window > Tabs); 'side' is the column on the left
function layoutOf (value) {
  return ['top', 'right', 'icons'].includes(value) ? value : 'side'
}

function clampWidth (width) {
  return Math.round(Math.min(maxWidth, Math.max(minWidth, width)))
}

const sidebar = {
  element: document.getElementById('navbar'),
  edge: document.getElementById('sidebar-edge'),
  taskList: document.getElementById('sidebar-tasks'),
  settingsButton: document.getElementById('settings-button'),
  width: defaultWidth,
  folded: false,
  // whether the address bar is always shown (Settings > Appearance > Window)
  addressBar: false,
  // 'side': a column down the left; 'right': down the right; 'icons': a narrow column of icons on the left;
  // 'top': a row across the top
  layout: 'side',
  // the side Icons only goes to: where the column last was, left or right (as Search keeps it), set
  // whenever Left or Right is chosen (settings 'tabsIconsSide')
  iconsSide: 'left',
  // the column on the window's right: Right, or Icons only after Right
  onRight: function () {
    return sidebar.layout === 'right' || (sidebar.layout === 'icons' && sidebar.iconsSide === 'right')
  },
  // the page as a card, with room round it and rounded corners
  card: false,
  // the column's width as drawn: Icons only is always narrow
  columnWidth: function () {
    return sidebar.layout === 'icons' ? iconsWidth : sidebar.width
  },
  // the edge the tabs sit against, and come out from when folded away
  edgeName: function () {
    return sidebar.layout === 'top' ? 'top' : (sidebar.onRight() ? 'right' : 'left')
  },
  // the window's buttons: at the left, or at the top of the column when it's on the right
  placeWindowButtons: function () {
    if (window.platformType !== 'mac') {
      return
    }
    const top = sidebar.layout === 'top'
    let x = 16
    if (sidebar.layout === 'right') {
      x = Math.round(window.innerWidth - sidebar.columnWidth() + 16)
    } else if (sidebar.layout === 'icons') {
      x = 10
    }
    ipc.invoke('setWindowButtonsY', top ? 11 : 15, x)
    // wider than the Icons only column: there Mini's own, stacked down it, stand in (js/navbar/trafficLights.js)
    const replaced = sidebar.layout === 'icons'
    if (replaced !== sidebar.buttonsReplaced) {
      sidebar.buttonsReplaced = replaced
      ipc.invoke('setWindowButtonsReplaced', replaced)
    }
  },
  // apply the current width and fold state to the CSS and to the page's bounds
  apply: function (options = {}) {
    // the main process is told when the tabs fold away or come back (the site names in Split View
    // are up all the time while they're away: main/miniPaneLabels.js)
    if (sidebar.toldFolded !== sidebar.folded) {
      sidebar.toldFolded = sidebar.folded
      ipc.send('tabsFolded', sidebar.folded)
    }
    const top = sidebar.layout === 'top'
    const right = sidebar.onRight()
    const column = sidebar.columnWidth()
    // a site asking to save a password: its question takes the tabs' place (js/passwordManager/passwordCapture.js)
    const saving = document.body.classList.contains('saving-password')
    let pageLeft, pageTop, pageRight
    if (saving) {
      // a strip across the whole window, as tall as the row it stands in for, the page under it
      pageLeft = 0
      pageRight = 0
      pageTop = top ? topBarHeight : sidebarTopRowHeight
    } else if (sidebar.folded) {
      // edge to edge
      pageLeft = 0
      pageRight = 0
      pageTop = 0
    } else {
      pageLeft = (top || right) ? 0 : column
      pageRight = right ? column : 0
      pageTop = top ? topBarHeight : 0
    }
    document.body.style.setProperty('--sidebar-width', column + 'px')
    document.body.style.setProperty('--page-left', pageLeft + 'px')
    document.body.style.setProperty('--page-right', pageRight + 'px')
    document.body.classList.toggle('sidebar-folded', sidebar.folded)
    document.body.classList.toggle('tabs-top', top)
    document.body.classList.toggle('tabs-right', right)
    document.body.classList.toggle('tabs-icons', sidebar.layout === 'icons')
    document.body.classList.toggle('page-card', sidebar.card)
    // the window's buttons centred in whichever row holds them: the column's 44px top row, or the 40px bar
    sidebar.placeWindowButtons()
    // the strip's height, for what's drawn over the page (find in page, the address field's veil...)
    if (saving) {
      document.body.style.setProperty('--page-top', pageTop + 'px', 'important')
    } else {
      document.body.style.removeProperty('--page-top')
    }
    // the window's buttons stay with the strip, even with the tabs folded away
    if (saving !== sidebar.wasSaving) {
      sidebar.wasSaving = saving
      ipc.invoke('setWindowButtonVisibility', saving || !sidebar.folded || sidebar.peeking)
    }

    /*
    The address, always shown, is a field among the tabs, as in Search: across the top, right after the
    window's buttons and before the task's icon; down the side, under the buttons, over the tabs. It
    takes no room from the page, and goes with the tabs when they're folded away.
    */
    webviews.setPageInsets({ left: pageLeft, right: pageRight, top: pageTop, addressBar: 0, card: sidebar.card ? cardMargin : 0 }, { animate: !!options.animate })
    const field = document.getElementById('address-bar')
    // the field grows in or closes (css/tabEditor.css) only when the setting changes, not when the
    // layout changes under it or Mini starts
    const moving = field && (sidebar.appliedLayout !== sidebar.layout || !field.isConnected || !sidebar.appliedOnce)
    if (moving) {
      document.body.classList.add('layout-settling')
    }
    document.body.classList.toggle('address-bar-shown', sidebar.addressBar)
    if (field) {
      const before = top ? sidebar.taskList : document.getElementById('tabs')
      if (field.nextElementSibling !== before) {
        sidebar.element.insertBefore(field, before)
      }
    }
    if (moving) {
      requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('layout-settling')))
    }
    sidebar.appliedLayout = sidebar.layout
    sidebar.appliedOnce = !!field
  },
  setLayout: function (layout) {
    const before = sidebar.layout
    sidebar.layout = layoutOf(layout)
    // changing between layouts: the tabs come in again where they now are, rather than appearing at once
    if (before !== sidebar.layout && sidebar.appliedOnce && !motion.reduced()) {
      sidebar.element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: motion.ease })
    }
    // the tasks' icons: at the column's foot, or at the start of the row, before the tabs (as Search
    // puts its spaces' icon in either)
    const taskList = sidebar.taskList
    if (sidebar.layout === 'top') {
      sidebar.element.insertBefore(taskList, document.getElementById('tabs'))
    } else {
      // at the column's foot, first: the task on the left, settings on the right
      const footer = document.getElementById('sidebar-footer')
      footer.insertBefore(taskList, footer.firstChild)
    }
    sidebar.renderTasks()
    sidebar.apply()
    tabBar.setDirection(sidebar.layout === 'top' ? 'horizontal' : 'vertical')
  },
  /*
  mod+S, animated as Search's column folds: the tabs slide away over the live page or in over it,
  with the browser UI raised above the page meanwhile (as when they peek), and the page itself
  takes the room or gives it up once, before or after, rather than being resized frame by frame.
  */
  foldDuration: 200,
  animating: false,
  setFolded: async function (folded) {
    if (folded === sidebar.folded || sidebar.animating) {
      return
    }
    const body = document.body
    const instant = motion.reduced()

    function settle () {
      settings.set('sidebarFolded', folded)
    }

    // the tabs are already out over the page: they just stay, and the page makes room
    if (!folded && sidebar.peeking) {
      clearTimeout(sidebar.peekTimer)
      clearInterval(sidebar.pointerTimer)
      sidebar.peeking = false
      sidebar.folded = false
      sidebar.apply()
      await ipc.invoke('lowerBrowserUI', 'peek')
      body.classList.remove('sidebar-peek', 'sidebar-peek-out', 'peek-live')
      ipc.invoke('setWindowButtonVisibility', true)
      settle()
      return
    }

    sidebar.endPeek({ immediately: true })

    if (instant) {
      sidebar.folded = folded
      sidebar.apply()
      ipc.invoke('setWindowButtonVisibility', !folded)
      settle()
      return
    }

    sidebar.animating = true
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
    body.classList.add('peek-live')
    await ipc.invoke('raiseBrowserUI', 'fold')

    if (folded) {
      // the page takes the whole window under the tabs; a couple of frames later (so the page's resize
      // and the start of the slide don't land in the same frame) they slide away over it
      body.classList.add('sidebar-animating')
      sidebar.folded = true
      sidebar.apply()
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      body.classList.add('fold-out')
      ipc.invoke('setWindowButtonVisibility', false)
      await wait(sidebar.foldDuration)
    } else {
      // the tabs slide in over the page, then the page makes room for them
      body.classList.add('sidebar-animating', 'fold-in')
      ipc.invoke('setWindowButtonVisibility', true)
      await wait(sidebar.foldDuration)
      sidebar.folded = false
      sidebar.apply()
    }

    await ipc.invoke('lowerBrowserUI', 'fold')
    body.classList.remove('sidebar-animating', 'fold-out', 'fold-in', 'peek-live')
    sidebar.animating = false
    settle()
  },
  toggle: function () {
    sidebar.setFolded(!sidebar.folded)
  },
  /*
  Folded away, the tabs come back out over the page while the pointer is at the window's edge
  (and stay while it's on them); with them come the traffic lights and somewhere to drag the window by.
  */
  peeking: false,
  peekBeganEditing: false,
  wasEditing: false,
  peekTimer: null,
  pointerTimer: null,
  awaySince: null,
  pointerEdge: null,
  // the pointer is at an edge (or has left it): arm or disarm the tabs coming out
  // which edge a point Mini reports (main/main.js, pointerInWindow) is at: just past the top (into the
  // menu bar, the window flush under it) counts as the top
  edgeAt: function (p) {
    if (!p || p.x < 0 || p.x > p.width || p.y > p.height || p.y < -40) {
      return null
    }
    return p.y <= 8 ? 'top' : (p.x <= 6 ? 'left' : (p.x >= p.width - 7 ? 'right' : null))
  },
  // whether a point (pointerInWindow) is at this edge: a corner is at both of its edges
  atEdge: function (p, edge) {
    if (!p || p.x < 0 || p.x > p.width || p.y > p.height || p.y < -40) return false
    if (edge === 'top') return p.y <= 8
    if (edge === 'left') return p.x <= 6
    if (edge === 'right') return p.x >= p.width - 7
    return false
  },
  pointerAt: function (edge) {
    sidebar.pointerEdge = edge
    if (!sidebar.folded || sidebar.peeking || sidebar.animating) {
      return
    }
    const wanted = sidebar.edgeName()
    if (edge !== wanted) {
      clearTimeout(sidebar.peekTimer)
      sidebar.peekTimer = null
      return
    }
    if (sidebar.peekTimer) {
      return
    }
    const timer = setTimeout(async function () {
      if (sidebar.peekTimer !== timer) return
      // still resting there, at whichever edge? Mini knows where the pointer is even when nothing reported it leaving
      let p = null
      try {
        p = await ipc.invoke('pointerInWindow')
      } catch (e) {}
      if (sidebar.peekTimer !== timer) return
      // (the window not in front: Mini isn't told, and the page's word for it is taken)
      if (p ? !sidebar.atEdge(p, wanted) : sidebar.pointerEdge !== wanted) {
        sidebar.peekTimer = null
        return
      }
      sidebar.peekTimer = null
      sidebar.startPeek()
    }, peekDelay[sidebar.layout === 'top' ? 'top' : 'side'])
    sidebar.peekTimer = timer
  },
  /*
  Out: the browser UI goes above the live page, transparent everywhere but the tabs, and the tabs
  slide in over the page as it is (no picture of it, so nothing blurred or waiting on a capture).
  */
  startPeek: async function () {
    // not over a site's question about saving a password, which is where they'd come out
    if (!sidebar.folded || sidebar.peeking || sidebar.animating || document.body.classList.contains('saving-password')) {
      return
    }
    sidebar.peeking = true
    // already typing when they came out: that isn't a reason to keep them
    sidebar.peekBeganEditing = document.body.classList.contains('is-edit-mode')
    sidebar.wasEditing = sidebar.peekBeganEditing
    sidebar.awaySince = null

    document.body.classList.add('peek-live')
    await ipc.invoke('raiseBrowserUI', 'peek')
    if (!sidebar.peeking) {
      return
    }
    document.body.classList.add('sidebar-peek')
    // the window's buttons come with the bar: shown as it's almost in place (its slide eases out, so it
    // is most of the way there by then), not after it has arrived, when the bar would show without them
    setTimeout(function () {
      if (sidebar.peeking) {
        ipc.invoke('setWindowButtonVisibility', true)
      }
    }, 90)
    sidebar.watchPointer()
  },
  endPeek: function (options = {}) {
    clearTimeout(sidebar.peekTimer)
    sidebar.peekTimer = null
    clearInterval(sidebar.pointerTimer)
    sidebar.pointerTimer = null
    if (!sidebar.peeking) {
      return
    }
    sidebar.peeking = false

    async function finish () {
      // under the page again first, then the UI's own background back: no frame of an empty window
      await ipc.invoke('lowerBrowserUI', 'peek')
      document.body.classList.remove('sidebar-peek', 'sidebar-peek-out', 'peek-live')
      if (sidebar.folded) {
        ipc.invoke('setWindowButtonVisibility', false)
      }
    }
    if (options.immediately || !document.body.classList.contains('sidebar-peek') || motion.reduced()) {
      finish()
    } else {
      // and they go as it starts to leave, rather than staying behind on their own while it slides away
      if (sidebar.folded) {
        ipc.invoke('setWindowButtonVisibility', false)
      }
      document.body.classList.add('sidebar-peek-out')
      setTimeout(finish, peekOutDuration)
    }
  },
  /*
  While the tabs are out, where the pointer really is decides whether they stay, as in Search:
  on them, near them, or just past the window's edge beyond them, they stay; that also holds while
  the window is dragged by them, since the window moves with the pointer. The page can't say, and
  the browser UI gets no mouse events over the window's drag areas, so the main process is asked.
  */
  watchPointer: function () {
    clearInterval(sidebar.pointerTimer)
    sidebar.pointerTimer = setInterval(async function () {
      if (!sidebar.peeking) {
        return
      }
      const point = await ipc.invoke('cursorInWindow')
      if (!point || !sidebar.peeking) {
        return
      }
      const r = sidebar.element.getBoundingClientRect()
      const edge = sidebar.edgeName()
      // around the tabs, and further past the window's edge they sit against
      const onTabs =
        point.x >= r.left - (edge === 'left' ? pastEdgeMargin : nearMargin) && point.x <= r.right + (edge === 'right' ? pastEdgeMargin : nearMargin) &&
        point.y >= r.top - (edge === 'top' ? pastEdgeMargin : nearMargin) && point.y <= r.bottom + nearMargin
      const typing = document.body.classList.contains('is-edit-mode')
      // an address being typed, from the tabs brought out, keeps them out until it's done
      const editing = typing && !sidebar.peekBeganEditing
      // done typing: the page came back on top, so the browser UI goes above it again
      if (sidebar.wasEditing && !typing) {
        ipc.invoke('raiseBrowserUI', 'peek')
      }
      sidebar.wasEditing = typing

      // a new task being named in them keeps them out too, until it's made or put away; and so do the
      // extensions' and the bookmarks' popovers opened from them (the pointer on one is off the tabs), any
      // menu (a tab's, the task menu), the icon picker and the rename sheet, until they're closed
      const body = document.body.classList
      const creating = ['creating-task', 'extensions-live', 'bookmarks-live', 'downloads-live', 'task-menu-live', 'menu-live', 'picker-live', 'renaming-task']
        .some(c => body.contains(c))
      if (onTabs || editing || creating) {
        sidebar.awaySince = null
      } else if (sidebar.awaySince === null) {
        sidebar.awaySince = Date.now()
      } else if (Date.now() - sidebar.awaySince >= awayDelay) {
        sidebar.endPeek()
      }
    }, pointerCheckInterval)
  },
  initializePeek: function () {
    // from the page, when there is one under the pointer
    webviews.bindIPC('pointer-edge', function (tabId, args) {
      if (tabId === tabs.getSelected()) {
        sidebar.pointerAt(args[0])
      }
    })
    // from the browser itself, when nothing covers it (a new tab, the task list): every move at an
    // edge counts, not only arriving there, so the tabs come out wherever the pointer was before
    // (pointerAt ignores repeats while it's already waiting to bring them out)
    let uiEdge = null
    document.addEventListener('mousemove', function (e) {
      if (!sidebar.folded || sidebar.peeking) {
        uiEdge = null
        return
      }
      const edge = e.clientY <= 8 ? 'top' : (e.clientX <= 6 ? 'left' : (e.clientX >= window.innerWidth - 7 ? 'right' : null))
      if (edge || edge !== uiEdge) {
        uiEdge = edge
        sidebar.pointerAt(edge)
      }
    }, { passive: true })

    /*
    And from Mini itself, where the pointer is in the window (main/main.js, pointerInWindow): a page that never
    loaded (a download, opened in a tab) reports nothing, and covers the browser's own edges above, so the
    tabs stayed away. Asked a few times a second, only while they're folded away and the window is in front;
    an edge counts as above, and the pointer just past the top (into the menu bar) is leaving through it.
    */
    let polledEdge = null
    setInterval(async function () {
      if (!sidebar.folded || sidebar.peeking) {
        polledEdge = null
        return
      }
      let p = null
      try {
        p = await ipc.invoke('pointerInWindow')
      } catch (e) {}
      if (!p) {
        return
      }
      // off every edge, out of the window included: a pass over the edge on the way out brings nothing
      const edge = sidebar.edgeAt(p)
      if (edge) {
        polledEdge = edge
        sidebar.pointerAt(edge)
      } else if (polledEdge) {
        polledEdge = null
        sidebar.pointerAt(null)
      }
    }, 150)

    // with the UI above the page, a click or a scroll anywhere off the tabs is meant for the page: put them
    // away (not one on a popover opened from them: scrolling the bookmarks, say)
    function offTabs (e) {
      if (sidebar.peeking && document.body.classList.contains('peek-live') && !sidebar.element.contains(e.target) &&
          !document.body.classList.contains('is-edit-mode') && !document.body.classList.contains('creating-task') &&
          !(e.target.closest && e.target.closest('#task-icon-picker, #extensions-popover, #bookmarks-popover, #downloads-popover, #new-task-dialog'))) {
        sidebar.endPeek({ immediately: e.type === 'mousedown' })
      }
    }
    document.addEventListener('mousedown', offTabs, true)
    document.addEventListener('wheel', offTabs, { passive: true, capture: true })

    // picking a tab leaves them out: they go once the pointer leaves them (watchPointer), as in Search;
    // the newly picked page is shown under them (main/viewManager.js, addPageView)
  },
  // the open Settings tab, or a new one (js/browserUI.js, openSettings)
  openSettings: function () {
    browserUI.openSettings()
  },
  /*
  The tasks, as a menu under the one icon in the row (as Search's spaces): each with its icon and name,
  the one you're in checked, then New Task… and Show All Tasks.
  */
  // the task menu, from its icon (the keyboard, the menu bar and !task open it too)
  showTaskMenu: function () {
    const button = document.querySelector('.task-menu-button')
    if (button) {
      sidebar.openTaskMenu(button)
    }
  },
  openTaskMenu: async function (anchor) {
    const taskIcons = require('util/taskIcons.js')
    const remoteMenu = require('remoteMenuRenderer.js')
    const items = await Promise.all(tasks.inWindow().map(async function (task, index) {
      return {
        label: tasks.nameOf(task),
        sublabel: task.private ? (tasks.nameOf(task) === l('taskPrivate') ? undefined : l('taskPrivate')) : (task.signedOut ? l('taskSignedOut') : undefined),
        type: 'checkbox',
        checked: task.id === tasks.getSelected().id,
        icon: await sidebar.menuIcon(taskIcons.iconOf(task, tasks.getIndex(task.id))),
        // ^1 to ^9: the first nine, by their place in the list (js/defaultKeybindings.js)
        // (macOS: elsewhere Control+number is already the tabs')
        accelerator: index < 9 && window.platformType === 'mac' ? 'Ctrl+' + (index + 1) : undefined,
        registerAccelerator: false,
        click: function () {
          browserUI.switchToTask(task.id)
        }
      }
    }))
    const current = tasks.getSelected()
    const currentIndex = tasks.getIndex(current.id)
    const currentName = tasks.nameOf(current)
    const currentIcon = taskIcons.iconOf(current, currentIndex)
    const iconItems = await Promise.all(taskIcons.list.map(async function (icon) {
      return {
        label: icon.name,
        type: 'checkbox',
        checked: icon.id === currentIcon,
        icon: await sidebar.menuIcon(icon.id),
        click: function () {
          tasks.update(current.id, { icon: icon.id })
        }
      }
    }))
    // a new task, then this one: renamed, its icon changed, or closed (any, Mini too, while another is left)
    const thisTask = [
      {
        label: l('newTask') + '…',
        // a private window's tasks are all private: New Private Task, below
        enabled: !browserUI.inPrivateWindow(),
        click: function () {
          // as the menu bar's New Task does
          ipc.emit('addTask')
        }
      },
      {
        label: l('appMenuNewPrivateTask'),
        icon: await sidebar.menuIcon('private'),
        click: function () {
          ipc.emit('addPrivateTask')
        }
      },
      {
        label: l('taskMenuRename').replace('%s', currentName),
        click: function () {
          require('tasks/newTaskDialog.js').openRename(current.name || currentName, function (name) {
            // emptied: back to its own name (Mini) or its numbered one
            tasks.update(current.id, { name: name || (current.home ? l('homeTaskName') : null) })
          })
        }
      },
      // a private task keeps its own (the hat and glasses): Icon itself greyed out
      { label: l('taskMenuIcon'), submenu: iconItems, enabled: !current.private }
    ]
    if (tasks.inWindow().length > 1) {
      thisTask.push({
        // "…" when closing it asks first (a page open in it), as Search's Delete “…”…
        label: l('taskMenuClose').replace('%s', currentName) + (browserUI.openPagesIn(current.id).length > 0 ? '…' : ''),
        click: function () {
          browserUI.closeTask(current.id)
        }
      })
    }

    const r = require('util/anchorRect.js')(anchor, 'start')
    // across the top it drops below the icon; at the column's foot it opens over it, the task you're in
    // at the icon (a pop-up button's menu), so it stays on screen
    const atFoot = sidebar.layout !== 'top'
    const x = Math.round(atFoot ? r.left - 22 : r.left)
    const y = Math.round(atFoot ? r.top + r.height / 2 - 11 : r.bottom + 4)
    remoteMenu.open([items, thisTask, [
      {
        // always asks first
        label: l('closeAllTasks') + '…',
        click: function () {
          browserUI.closeAllTasks()
        }
      }
    ]], x, y, {
      positioningItem: atFoot ? currentIndex : undefined,
      // folded tabs brought out stay out while it's open (sidebar.watchPointer)
      onClose: () => document.body.classList.remove('task-menu-live')
    })
    document.body.classList.add('task-menu-live')
  },
  // a task icon as a small picture for a native menu (macOS tints it to suit the menu)
  menuIcon: function (id) {
    const icon = require('util/taskIcons.js').get(id)
    return require('util/menuIcon.js')(icon.path)
  },
  renderTasks: function () {
    const taskList = sidebar.taskList
    taskList.textContent = ''

    // always there, even for one task: it's the way to every task, and to a new one
    if (tasks.getLength() < 1) {
      return
    }

    const taskIcons = require('util/taskIcons.js')

    // as Search has it, across the top and at the column's foot alike: one icon, the task you're in;
    // a click lists them all (openTaskMenu)
    const current = tasks.getSelected()
    if (!current) {
      return
    }
    const index = tasks.getIndex(current.id)
    const name = tasks.nameOf(current)
    const tile = document.createElement('button')
    // a private task's tile, inverted, so you can tell it from the others at a glance (css/tabBar.css)
    tile.className = 'sidebar-task active task-menu-button' + (current.private ? ' private' : '')
    tile.tabIndex = -1
    // "Private" once, not "Private · Private" (a private window's task is named so)
    const label = current.private ? (name === l('taskPrivate') ? name : name + ' · ' + l('taskPrivate')) : (current.signedOut ? name + ' · ' + l('taskSignedOut') : name)
    tile.title = label
    tile.setAttribute('aria-label', label)
    tile.setAttribute('aria-haspopup', 'menu')
    tile.innerHTML = taskIcons.svg(taskIcons.iconOf(current, index))
    tile.addEventListener('click', function () {
      sidebar.openTaskMenu(tile)
    })
    taskList.appendChild(tile)
  },
  initializeResizing: function () {
    let startX = 0
    let startWidth = 0
    let pendingWidth = null

    function onMove (e) {
      const firstFrame = pendingWidth === null
      // keep the width tracking the pointer; on the right, the column grows as its left edge moves left
      const moved = e.clientX - startX
      pendingWidth = clampWidth(startWidth + (sidebar.onRight() ? -moved : moved))
      // resize at most once per frame; the page view is moved over IPC, so don't flood it
      if (firstFrame) {
        requestAnimationFrame(function () {
          if (pendingWidth !== null) {
            sidebar.width = pendingWidth
            sidebar.apply()
            pendingWidth = null
          }
        })
      }
    }

    function onUp (e) {
      sidebar.edge.releasePointerCapture(e.pointerId)
      sidebar.edge.removeEventListener('pointermove', onMove)
      sidebar.edge.removeEventListener('pointerup', onUp)
      sidebar.edge.removeEventListener('pointercancel', onUp)
      document.body.classList.remove('is-resizing-sidebar')
      settings.set('sidebarWidth', sidebar.width)
    }

    sidebar.edge.addEventListener('pointerdown', function (e) {
      // Icons only stays narrow
      if (e.button !== 0 || sidebar.layout === 'icons') {
        return
      }
      startX = e.clientX
      startWidth = sidebar.width
      sidebar.edge.setPointerCapture(e.pointerId)
      sidebar.edge.addEventListener('pointermove', onMove)
      sidebar.edge.addEventListener('pointerup', onUp)
      sidebar.edge.addEventListener('pointercancel', onUp)
      document.body.classList.add('is-resizing-sidebar')
      e.preventDefault()
    })

    // double-click the edge to go back to the default width
    sidebar.edge.addEventListener('dblclick', function () {
      sidebar.width = defaultWidth
      sidebar.apply()
      settings.set('sidebarWidth', defaultWidth)
    })
  },
  initialize: function () {
    const savedWidth = settings.get('sidebarWidth')
    sidebar.width = savedWidth ? clampWidth(savedWidth) : defaultWidth
    sidebar.folded = settings.get('sidebarFolded') === true
    sidebar.addressBar = settings.get('alwaysShowAddressBar') === true
    sidebar.card = settings.get('pageCard') === true
    sidebar.setLayout(settings.get('tabLayout'))
    // The page as a card: its corners rounded (main/pageChrome.js), the room round it eased in or out
    ipc.send('setPageCorners', sidebar.card ? cardRadius : 0)
    settings.listen('pageCard', function (value) {
      if ((value === true) !== sidebar.card) {
        sidebar.card = value === true
        ipc.send('setPageCorners', sidebar.card ? cardRadius : 0)
        sidebar.apply({ animate: !motion.reduced() })
      }
    })
    // the window resized: the buttons stay at the top of a column on the right
    window.addEventListener('resize', function () {
      if (sidebar.layout === 'right') {
        sidebar.placeWindowButtons()
      }
    })
    // Settings > Appearance > Window > Always show the address bar; applies at once
    // hidden or shown from Settings (Hide the column until the pointer reaches the edge), as mod+S does
    settings.listen('sidebarFolded', function (value) {
      if ((value === true) !== sidebar.folded) {
        sidebar.setFolded(value === true)
      }
    })
    settings.listen('alwaysShowAddressBar', function (value) {
      if ((value === true) !== sidebar.addressBar) {
        sidebar.addressBar = value === true
        sidebar.apply()
      }
    })
    // the side Icons only takes: where the column was last (first, so Mini starts with it there)
    settings.listen('tabsIconsSide', function (value) {
      const side = value === 'right' ? 'right' : 'left'
      if (side !== sidebar.iconsSide) {
        sidebar.iconsSide = side
        if (sidebar.layout === 'icons') {
          sidebar.apply()
        }
      }
    })
    // switched in Settings > Appearance > Window; applies at once
    settings.listen('tabLayout', function (value) {
      if (layoutOf(value) !== sidebar.layout) {
        sidebar.setLayout(value)
      }
    })
    if (sidebar.folded) {
      ipc.invoke('setWindowButtonVisibility', false)
    }

    sidebar.initializeResizing()
    sidebar.initializePeek()

    keybindings.defineShortcut('toggleSidebar', sidebar.toggle)
    ipc.on('toggleSidebar', sidebar.toggle)

    sidebar.settingsButton.addEventListener('click', sidebar.openSettings)

    // re-render the task tiles at most once per frame, however many task events arrive together
    let renderQueued = false
    function queueRender () {
      if (renderQueued) {
        return
      }
      renderQueued = true
      requestAnimationFrame(function () {
        renderQueued = false
        sidebar.renderTasks()
      })
    }
    tasks.on('task-added', queueRender)
    tasks.on('task-destroyed', queueRender)
    tasks.on('task-selected', queueRender)
    // a task's new icon or name (or anything else about it) shows straight away
    tasks.on('task-updated', queueRender)
    tasks.on('state-sync-change', queueRender)
    queueRender()
  }
}

module.exports = sidebar
