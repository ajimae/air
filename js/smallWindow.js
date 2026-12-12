/*
Open in Small Window (the tab's menu, js/navbar/tabContextMenu.js): the tab's page in a small window of its own
(main/miniSmallWindow.js), as Search's (Little.swift), and back where it was with Open in Mini.

The tab leaves its row, its page untouched (the main process takes it before the tab's closing would have it
go), and is kept with its task meanwhile (task.small: its saved state and where it was), so the other windows
know, and a quit or a crash brings it back to its row (js/sessionRestore.js). Back with Open in Mini it goes
to the same task, at the same place, live; closed, Reopen Closed Tab brings it back.
*/
const browserUI = require('browserUI.js')
const webviews = require('webviews.js')
const tabBar = require('navbar/tabBar.js')
const urlParser = require('util/urlParser.js')

// the tab kept with its task, changed (or taken off: change returns null)
function keepInTask (taskId, tabId, change) {
  const task = tasks.get(taskId)
  if (!task) return null
  const list = task.small || []
  const found = list.find(t => t.id === tabId) || null
  const next = list.map(t => (t.id === tabId ? change(t) : t)).filter(Boolean)
  tasks.update(taskId, { small: next })
  return found
}

// the task a small window's tab is kept with, by its id, or wherever it is
function keptIn (taskId, tabId) {
  const own = tasks.get(taskId)
  if (own && (own.small || []).some(t => t.id === tabId)) return own
  return tasks.find(t => (t.small || []).some(k => k.id === tabId)) || null
}

const smallWindow = {
  // a website's page, not a private tab (whose page goes with it), not one of Mini's own pages
  can: function (tabId) {
    const task = tasks.getTaskContainingTab(tabId)
    const tab = task && task.tabs.get(tabId)
    return !!tab && !tab.private && /^(https?|file):/i.test(tab.url || '') && !urlParser.isInternalURL(tab.url)
  },

  open: function (tabId) {
    if (!smallWindow.can(tabId)) return
    const task = tasks.getTaskContainingTab(tabId)
    // asleep: its page first (opened as it was), and it goes as that
    if (!webviews.hasViewForTab(tabId)) {
      webviews.add(tabId)
    }
    const index = task.tabs.getIndex(tabId)
    const kept = Object.assign(task.tabs.toPermanentState(task.tabs.get(tabId)), { selected: false, smallIndex: index })
    const partition = webviews.viewPartitions[tabId] || webviews.partitionForTab(tabId)
    tasks.update(task.id, { small: (task.small || []).filter(t => t.id !== tabId).concat([kept]) })
    // before the tab closes: its page is taken out first, so closing it leaves the page as it is
    ipc.send('openSmallWindow', { id: tabId, tab: kept, taskId: task.id, index: index, partition: partition })
    if (task.id === tasks.getSelected().id) {
      browserUI.closeTab(tabId, false)
    } else {
      task.tabs.destroy(tabId, true, false)
    }
  },

  // Open in Mini: back in its task, where it was, with its page as it is now
  giveBack: function (data) {
    const tabId = String(data.tab.id)
    const from = keptIn(data.taskId, tabId)
    const saved = from ? keepInTask(from.id, tabId, () => null) : null
    let task = from || tasks.get(data.taskId)
    if (!task || (task.owner && task.owner !== windowId)) {
      task = tasks.getSelected()
    }
    if (task.id !== tasks.getSelected().id) {
      browserUI.switchToTask(task.id)
    }
    // the empty tab that took its place, when it was the last
    const selected = tabs.get(tabs.getSelected())
    const replacing = selected && !selected.url && !selected.private ? selected.id : null

    // loaded, unless it's still loading now (a new tab counts as not yet loaded, and the reload button and the
    // tab's mark would show it loading for good: its page finished long ago, out here)
    const state = Object.assign({}, saved || {}, data.tab, { id: tabId, selected: false, loaded: !data.loading })
    delete state.smallIndex
    tabs.add(state, { atEnd: true })
    const index = saved && Number.isInteger(saved.smallIndex) ? saved.smallIndex : (Number.isInteger(data.index) ? data.index : null)
    if (index !== null && index < tabs.count() - 1) {
      const moved = tabs.splice(tabs.getIndex(tabId), 1)[0]
      tabs.splice(index, 0, moved)
    }
    // its page is the one it had: not made again
    tabs.update(tabId, { hasWebContents: true })
    if (data.partition) webviews.viewPartitions[tabId] = data.partition
    tabBar.addTab(tabId)
    tabBar.updateAll()
    browserUI.switchToTab(tabId)
    if (replacing && replacing !== tabId && tabs.has(replacing)) {
      browserUI.closeTab(replacing, false)
    }
  },

  initialize: function () {
    ipc.on('smallWindowReturn', function (e, data) {
      if (data && data.tab && data.tab.id) smallWindow.giveBack(data)
    })
    // its page moved on: the tab kept with its task with it
    ipc.on('smallWindowUpdate', function (e, data) {
      const task = data && keptIn(data.taskId, String(data.id))
      if (task) keepInTask(task.id, String(data.id), t => Object.assign({}, t, { url: data.url || t.url, title: data.title || t.title, navHistory: null }))
    })
    // closed: a closed tab, which Reopen Closed Tab brings back
    ipc.on('smallWindowClosed', function (e, data) {
      const task = data && keptIn(data.taskId, String(data.id))
      if (!task) return
      const kept = keepInTask(task.id, String(data.id), () => null)
      const closed = Object.assign({}, kept || {}, data.tab || {}, { selected: false })
      delete closed.smallIndex
      task.tabHistory.push(closed)
    })
    // a visit in a small window, in history as a tab's
    ipc.on('smallWindowPage', function (e, data) {
      if (data && data.url) require('places/places.js').recordVisit(data.url, data.title, data.text || '')
    })
  }
}

module.exports = smallWindow
