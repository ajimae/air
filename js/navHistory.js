/*
A tab's back and forward history, kept with the tab (tab.navHistory: { index, entries: [{ url, title }] })
so it lasts as the tab does: across a relaunch, when a task's tabs come back (Return to Task in the
address field's suggestions), and when a closed tab is opened again. Chrome and Safari keep it the same way.

As a page goes somewhere (or its title changes), the history is read back from its page (main process,
navigationHistory) a moment later and kept: the 50 entries nearest the page it's on, without each page's
saved state (scroll and form positions, which can run to many kilobytes each). When the tab's page is made
again it's given the whole list (js/webviews.js, add), and opens at the same place in it.
*/
const webviews = require('webviews.js')

const MOST = 50
const waiting = new Map() // tab id -> timer

function keep (tabId) {
  clearTimeout(waiting.get(tabId))
  waiting.set(tabId, setTimeout(async function () {
    waiting.delete(tabId)
    const task = tasks.getTaskContainingTab(tabId)
    if (!task || !webviews.hasViewForTab(tabId)) return
    const tab = task.tabs.get(tabId)
    // a private tab leaves nothing behind
    if (tab.private) return
    let history
    try {
      history = await webviews.getNavigationHistory(tabId)
    } catch (e) {
      return
    }
    if (!history || !history.entries || !history.entries.length) return
    let start = Math.max(0, history.activeIndex - (MOST - 1))
    const end = Math.min(history.entries.length, start + MOST)
    start = Math.max(0, end - MOST)
    const entries = history.entries.slice(start, end)
      .map(e => ({ url: e.url, title: e.title || '' }))
    const kept = { index: history.activeIndex - start, entries }
    // only worth keeping with somewhere to go back or forward to
    const value = entries.length > 1 ? kept : null
    if (JSON.stringify(value) !== JSON.stringify(tab.navHistory || null) && task.tabs.has(tabId)) {
      task.tabs.update(tabId, { navHistory: value })
    }
  }, 400))
}

module.exports = {
  // the history to give a tab's page as it's made, if it has one and it ends where the tab is
  forTab: function (tab) {
    const h = tab && tab.navHistory
    if (!h || !Array.isArray(h.entries) || h.entries.length < 2) return null
    const index = Math.min(Math.max(0, h.index | 0), h.entries.length - 1)
    if (!tab.url || h.entries[index].url !== tab.url) return null
    if (!h.entries.every(e => e && typeof e.url === 'string' && e.url)) return null
    return { index, entries: h.entries.map(e => ({ url: e.url, title: e.title || '' })) }
  },
  initialize: function () {
    webviews.bindEvent('did-navigate', tabId => keep(tabId))
    webviews.bindEvent('did-navigate-in-page', tabId => keep(tabId))
    webviews.bindEvent('page-title-updated', tabId => keep(tabId))
  }
}
