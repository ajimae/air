const webviews = require('webviews.js')
const urlParser = require('util/urlParser.js')

/*
Records each tab's favicon so the sidebar and the task list can show it.

An icon is kept while the tab moves around the same site (Chromium only reports an icon when it
changes, so a second page of a site may never report one), and dropped as soon as the tab goes to
another site, whose own icon replaces it when it arrives; until then the tab shows the site's letter.
*/

const tabFavicon = {
  initialize: function () {
    webviews.bindEvent('page-favicon-updated', function (tabId, favicons) {
      const tab = tabs.get(tabId)
      if (!tab || tab.private || !favicons || !favicons[0]) {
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
  }
}

module.exports = tabFavicon
