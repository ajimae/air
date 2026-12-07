/*
The History and Downloads pages (pages/history, pages/downloads) ask the browser UI for what they show and
do, through js/preload/miniPages.js, and are told when it changes. Only those pages are answered: a request
from any other tab, or from one page about the other, is ignored. Their rows' right-click menus are native
ones, opened from here.
*/

const browserUI = require('browserUI.js')
const webviews = require('webviews.js')
const remoteMenu = require('remoteMenuRenderer.js')
const places = require('places/places.js')
const bookmarks = require('bookmarks.js')
const downloads = require('downloadManager.js')

const isPage = {
  history: url => browserUI.isHistoryURL(url),
  downloads: url => browserUI.isDownloadsURL(url)
}

function tabURL (tabId) {
  const task = tasks.getTaskContainingTab(tabId)
  const tab = task && task.tabs.get(tabId)
  return tab ? tab.url : ''
}

function tell (tabId, event, data) {
  webviews.callAsync(tabId, 'send', ['miniPageEvent', { event, data }])
}

// every open page of this kind, in any task
function tellAll (page, event, data) {
  tasks.forEach(function (task) {
    task.tabs.get().forEach(function (tab) {
      if (isPage[page](tab.url) && webviews.hasViewForTab(tab.id)) tell(tab.id, event, data)
    })
  })
}

function openURL (url, how) {
  if (!/^(https?|file):/i.test(url)) return
  if (how === 'background') {
    browserUI.addTab(tabs.add({ url }), { enterEditMode: false, openInBackground: true })
  } else {
    webviews.update(tabs.getSelected(), url)
  }
}

/* ---- History ---- */

const historyRequests = {
  // every page visited, newest first: its address, title and last visit (the page groups them by day)
  list: async function () {
    const items = (await places.getAllItems()) || []
    return items
      .filter(i => i && /^(https?|file):/i.test(i.url || '') && i.lastVisit)
      .sort((a, b) => b.lastVisit - a.lastVisit)
      .map(i => ({ url: i.url, title: i.title || '', lastVisit: i.lastVisit, visitCount: i.visitCount || 1 }))
  },
  open: async function ({ url, how }) {
    openURL(url, how)
  },
  icons: async function ({ urls }) {
    return bookmarks.icons((urls || []).slice(0, 60))
  },
  remove: async function ({ url }) {
    await places.deleteHistory(url)
    tellAll('history', 'changed')
  },
  // asked first, as Search asks before deleting
  clear: async function () {
    const answer = await ipc.invoke('miniDialog', {
      title: l('historyClearConfirm'),
      detail: l('historyClearDetail'),
      buttons: [l('dialogSkipButton'), l('historyClearButton')],
      defaultId: 1,
      cancelId: 0,
      danger: true
    }).catch(() => ({ response: 0 }))
    if (answer.response !== 1) return false
    places.deleteAllHistory()
    setTimeout(() => tellAll('history', 'changed'), 300)
    return true
  },
  menu: async function ({ url }, tabId) {
    remoteMenu.open([
      [
        { label: l('historyOpenNewTab'), click: () => openURL(url, 'background') }
      ],
      [
        { label: l('historyCopyLink'), click: () => electron.clipboard.writeText(url) }
      ],
      [
        { label: l('historyRemove'), click: () => historyRequests.remove({ url }) }
      ]
    ])
  }
}

/* ---- Downloads ---- */

const downloadRequests = {
  // every download kept, newest first, with whether its file is still there
  list: async function () {
    const list = downloads.keptList()
    const exists = await ipc.invoke('downloadFilesExist', list.map(d => d.path)).catch(() => [])
    return list.map((d, i) => Object.assign(d, { exists: d.status !== 'completed' || exists[i] !== false }))
  },
  icon: async function ({ path }) {
    return ipc.invoke('downloadFileIcon', path).catch(() => null)
  },
  open: async function ({ path }) {
    electron.shell.openPath(path)
  },
  reveal: async function ({ path }) {
    ipc.invoke('showItemInFolder', path)
  },
  stop: async function ({ path }) {
    ipc.send('cancelDownload', path)
  },
  pause: async function ({ path }) {
    ipc.send('pauseDownload', path)
  },
  resume: async function ({ path }) {
    ipc.send('resumeDownload', path)
  },
  remove: async function ({ path }) {
    downloads.forget(path)
  },
  // the finished and failed ones; those still coming in stay
  clear: async function () {
    downloads.forgetAll()
  },
  drag: async function ({ path }) {
    ipc.invoke('startFileDrag', path)
  },
  menu: async function ({ path, url, status, exists }) {
    const done = status === 'completed' && exists
    remoteMenu.open([
      [
        { label: l('downloadOpen'), enabled: done, click: () => electron.shell.openPath(path) },
        { label: l('downloadShowInFinder'), enabled: done, click: () => ipc.invoke('showItemInFolder', path) }
      ],
      [
        { label: l('downloadCopyAddress'), enabled: !!url, click: () => electron.clipboard.writeText(url) }
      ],
      [
        status === 'progressing'
          ? { label: l('downloadStop'), click: () => ipc.send('cancelDownload', path) }
          : { label: l('downloadRemove'), click: () => downloads.forget(path) }
      ]
    ])
  }
}

const requests = { history: historyRequests, downloads: downloadRequests }

function initialize () {
  webviews.bindIPC('miniPageRequest', async function (tabId, args) {
    const { page, requestId, op, arg } = (args && args[0]) || {}
    // only the page it says it is, and only from that page's own tab
    if (!isPage[page] || !isPage[page](tabURL(tabId)) || !requests[page][op]) return
    let reply
    try {
      reply = { requestId, result: await requests[page][op](arg || {}, tabId) }
    } catch (e) {
      console.warn(page + ' page', op, e)
      reply = { requestId, error: String((e && e.message) || e) }
    }
    tell(tabId, 'result', reply)
  })
  downloads.onChange(() => tellAll('downloads', 'changed'))
}

module.exports = { initialize }
