const webviews = require('webviews.js')
const urlParser = require('util/urlParser.js')
const settings = require('util/settings/settings.js')

/*
Records each tab's favicon so the sidebar and the task list can show it.

An icon is kept while the tab moves around the same site (Chromium only reports an icon when it
changes, so a second page of a site may never report one), and dropped as soon as the tab goes to
another site, whose own icon replaces it when it arrives; until then the tab shows the site's letter.

A private tab shows the site's letter, unless Settings > Privacy > Show site icons in private tabs is on: then its
icon is fetched through the private tab itself (main/viewManager.js, privateFavicon) and kept as a data URL, so
nothing of it goes through your ordinary sign-ins or onto disk. Private tabs aren't saved, nor their icons
remembered (js/util/faviconCache.js).
*/

function showPrivateIcon (tabId, iconURL) {
  const tab = tabs.get(tabId)
  if (tab.favicon && tab.favicon.source === iconURL) {
    return
  }
  if (/^data:image\//.test(iconURL)) {
    tabs.update(tabId, { favicon: { url: iconURL, source: iconURL } })
    return
  }
  ipc.invoke('privateFavicon', { id: tabId, url: iconURL }).then(function (dataURL) {
    const now = tabs.get(tabId)
    // still that tab, still wanted, and not since gone elsewhere
    if (!dataURL || !now || settings.get('privateFavicons') !== true || (now.favicon && now.favicon.source === iconURL)) {
      return
    }
    tabs.update(tabId, { favicon: { url: dataURL, source: iconURL } })
  })
}

const tabFavicon = {
  initialize: function () {
    webviews.bindEvent('page-favicon-updated', function (tabId, favicons) {
      const tab = tabs.get(tabId)
      if (!tab || !favicons || !favicons[0]) {
        return
      }
      if (tab.private) {
        if (settings.get('privateFavicons') === true) {
          showPrivateIcon(tabId, favicons[0])
        }
        return
      }
      if (!tab.favicon || tab.favicon.url !== favicons[0]) {
        tabs.update(tabId, { favicon: { url: favicons[0] } })
      }
    })

    webviews.bindEvent('did-start-navigation', function (tabId, url, isInPlace, isMainFrame) {
      const tab = tabs.get(tabId)
      if (!isMainFrame || isInPlace || !tab || !tab.favicon) {
        return
      }
      if (urlParser.getDomain(url) !== urlParser.getDomain(tab.url)) {
        tabs.update(tabId, { favicon: null })
      }
    })

    // turned off: the private tabs' icons go, back to their letters (turned on, each shows its icon as it next loads)
    settings.listen('privateFavicons', function (value) {
      if (value === true) {
        return
      }
      tasks.forEach(function (task) {
        task.tabs.forEach(function (tab) {
          if (tab.private && tab.favicon) {
            task.tabs.update(tab.id, { favicon: null })
          }
        })
      })
    })
  }
}

module.exports = tabFavicon
