/*
Tabs picked in the column, as Search picks them (Browser.swift: extendTabSelection, pickedTabs, and the
picked tabs' menu in TabBar.swift):
- ⌘-click picks a tab, or puts it back, without going to it; the first ⌘-click picks the tab on screen too.
- ⇧-click picks the run from the last one picked (or the tab on screen) to the one clicked; ⌘⇧ adds it.
- A plain click, another tab or task coming to the front, or Esc, lets them go.
Picked tabs wear the live grey. Right-clicked, one of them gives the menu for all of them; ⌥⌘N with two
to four picked puts them side by side; carried, they go together.
*/

const settings = require('util/settings/settings.js')

const tabSelection = {
  ids: new Set(),
  anchor: null,

  // in the column's order, the ones still there
  picked: function () {
    return tabs.get().map(t => t.id).filter(id => tabSelection.ids.has(id))
  },
  count: function () {
    return tabSelection.picked().length
  },
  isPicked: function (id) {
    return tabSelection.ids.has(String(id))
  },

  // a ⌘- or ⇧-click on a tab
  click: function (id, e) {
    id = String(id)
    const order = tabs.get().map(t => t.id)
    const end = order.indexOf(id)
    if (end === -1) return
    if (e.shiftKey) {
      const startId = tabSelection.anchor && order.includes(tabSelection.anchor) ? tabSelection.anchor : tabs.getSelected()
      const start = order.indexOf(startId) === -1 ? end : order.indexOf(startId)
      const run = order.slice(Math.min(start, end), Math.max(start, end) + 1)
      if (e.metaKey) {
        run.forEach(r => tabSelection.ids.add(r))
      } else {
        tabSelection.ids = new Set(run)
      }
      tabSelection.anchor = order[start]
    } else {
      // the first one picked brings the tab on screen with it
      if (tabSelection.ids.size === 0 && tabs.getSelected() && tabs.getSelected() !== id) {
        tabSelection.ids.add(tabs.getSelected())
      }
      if (tabSelection.ids.has(id)) tabSelection.ids.delete(id)
      else tabSelection.ids.add(id)
      tabSelection.anchor = id
    }
    // one alone is no selection
    if (tabSelection.ids.size === 1 && tabSelection.ids.has(tabs.getSelected())) {
      tabSelection.ids.clear()
    }
    tabSelection.render()
  },

  clear: function () {
    if (tabSelection.ids.size === 0 && !tabSelection.anchor) return
    tabSelection.ids.clear()
    tabSelection.anchor = null
    tabSelection.render()
  },

  render: function () {
    document.querySelectorAll('#tabs-inner .tab-item').forEach(function (el) {
      el.classList.toggle('picked', tabSelection.ids.has(el.getAttribute('data-tab')))
    })
  },

  /* ---- what can be done with them ---- */

  // two to four that can go side by side, and aren't already one split's
  splittable: function () {
    const splitView = require('splitView.js')
    const picked = tabSelection.picked()
    if (!splitView.enabled() || picked.length < 2 || picked.length > splitView.MOST) return null
    const first = tabs.get(picked[0])
    if (!picked.every(id => !!tabs.get(id).private === !!first.private)) return null
    const together = splitView.splitFor(picked[0])
    if (together && picked.every(id => together.tabs.includes(id)) && together.tabs.length === picked.length) return null
    return picked
  },

  // side by side, the first in the column on the left, the tab asked from (or the first) with the keys
  openInSplit: function (focusId) {
    const splitView = require('splitView.js')
    const picked = tabSelection.splittable()
    if (!picked) return
    tabSelection.clear()
    // each leaves any split it was in; then the first two make a pair and the rest join it in order
    picked.forEach(id => splitView.leave(id, { quiet: true }))
    splitView.pair(picked[1], picked[0], false)
    for (let i = 2; i < picked.length; i++) {
      splitView.pair(picked[i], picked[i - 1], false)
    }
    splitView.focusPane(focusId && picked.includes(String(focusId)) ? String(focusId) : picked[0])
  },

  close: function () {
    const browserUI = require('browserUI.js')
    const picked = tabSelection.picked()
    tabSelection.clear()
    // the one on screen last, so a neighbour doesn't come up only to go
    const selected = tabs.getSelected()
    picked.filter(id => id !== selected).forEach(id => browserUI.closeTab(id))
    if (picked.includes(selected)) browserUI.closeTab(selected)
  },

  closeOthers: function () {
    const browserUI = require('browserUI.js')
    const keep = new Set(tabSelection.picked())
    tabSelection.clear()
    if (!keep.has(tabs.getSelected())) {
      browserUI.switchToTab(Array.from(keep)[0])
    }
    tabs.get().map(t => t.id).filter(id => !keep.has(id)).forEach(id => browserUI.closeTab(id))
  },

  copyAddresses: function () {
    const urlParser = require('util/urlParser.js')
    const lines = tabSelection.picked().map(id => tabs.get(id).url).filter(Boolean).map(u => urlParser.getSourceURL(u))
    if (lines.length) ipc.send('clipboardWriteItem', { 'text/plain': lines.join('\n') })
  },

  toggleMute: function () {
    const webviews = require('webviews.js')
    const picked = tabSelection.picked().map(id => tabs.get(id))
    // unmuted when every one is muted; otherwise the ones still playing are muted
    const allMuted = picked.every(t => t.muted)
    picked.forEach(function (t) {
      if (!!t.muted === allMuted) {
        tabs.update(t.id, { muted: !allMuted })
        if (webviews.hasViewForTab(t.id)) webviews.callAsync(t.id, 'setAudioMuted', !allMuted)
      }
    })
  },

  menu: function (tabId, x, y) {
    const remoteMenu = require('remoteMenuRenderer.js')
    const picked = tabSelection.picked()
    const n = picked.length
    const groups = []
    if (require('splitView.js').enabled()) {
      groups.push([{ label: l('tabsPickedSplit').replace('%n', n), enabled: !!tabSelection.splittable(), click: () => tabSelection.openInSplit(tabId) }])
    }
    const allMuted = picked.every(id => tabs.get(id).muted)
    groups.push([
      { label: l('tabsPickedCopy'), enabled: picked.some(id => tabs.get(id).url), click: () => tabSelection.copyAddresses() },
      { label: l(allMuted ? 'tabsPickedUnmute' : 'tabsPickedMute').replace('%n', n), click: () => tabSelection.toggleMute() }
    ])
    groups.push([
      { label: l('tabsPickedClose').replace('%n', n), click: () => tabSelection.close() },
      { label: l('tabsPickedCloseOthers'), enabled: tabs.count() > n, click: () => tabSelection.closeOthers() }
    ])
    remoteMenu.open(groups, Math.round(x), Math.round(y))
  },

  initialize: function () {
    // another tab or task in front: let go
    tasks.on('tab-selected', function (id) {
      if (tabSelection.ids.size && !tabSelection.ids.has(String(id))) tabSelection.clear()
    })
    tasks.on('task-selected', () => tabSelection.clear())
    // gone tabs aren't picked
    tasks.on('tab-destroyed', function (id) {
      if (tabSelection.ids.delete(String(id))) tabSelection.render()
    })
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') tabSelection.clear()
    })
    settings.listen('tabLayout', () => setTimeout(tabSelection.render, 0))
  }
}

module.exports = tabSelection
