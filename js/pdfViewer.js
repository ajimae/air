/* handles viewing pdf files using pdf.js. Recieves events from main.js will-download */

const webviews = require('webviews.js')
const urlParser = require('util/urlParser.js')
const settings = require('util/settings/settings.js')

const PDFViewer = {
  url: {
    base: 'mini://app/pages/pdfViewer/index.html',
    queryString: '?url=%l'
  },
  isPDFViewer: function (tabId) {
    return tabs.get(tabId).url.startsWith(PDFViewer.url.base)
  },
  printPDF: function (viewerTabId) {
    if (!PDFViewer.isPDFViewer(viewerTabId)) {
      throw new Error("attempting to print in a tab that isn't a PDF viewer")
    }

    webviews.callAsync(tabs.getSelected(), 'executeJavaScript', 'parentProcessActions.printPDF()')
  },
  savePDF: function (viewerTabId) {
    if (!PDFViewer.isPDFViewer(viewerTabId)) {
      throw new Error("attempting to save in a tab that isn't a PDF viewer")
    }

    webviews.callAsync(tabs.getSelected(), 'executeJavaScript', 'parentProcessActions.downloadPDF()')
  },
  startFindInPage: function (viewerTabId) {
    if (!PDFViewer.isPDFViewer(viewerTabId)) {
      throw new Error("attempting to call startFindInPage in a tab that isn't a PDF viewer")
    }

    webviews.callAsync(tabs.getSelected(), 'executeJavaScript', 'parentProcessActions.startFindInPage()')
  },
  endFindInPage: function (viewerTabId) {
    if (!PDFViewer.isPDFViewer(viewerTabId)) {
      throw new Error("attempting to call endFindInPage in a tab that isn't a PDF viewer")
    }

    webviews.callAsync(tabs.getSelected(), 'executeJavaScript', 'parentProcessActions.endFindInPage()')
  },
  handlePDFOpenEvent: function (event, data) {
    if (!data.tabId) {
      var matchingTabs = tabs.get().filter(t => urlParser.getSourceURL(t.url) === data.url).sort((a, b) => { return b.lastActivity - a.lastActivity })
      if (matchingTabs[0]) {
        data.tabId = matchingTabs[0].id
      }
    }
    if (!data.tabId) {
      console.warn('missing tab ID for PDF', data.url, tabs.get().map(t => t.url))
      return
    }
    var PDFurl = PDFViewer.url.base + PDFViewer.url.queryString.replace('%l', encodeURIComponent(data.url))
    // one on this computer: Mini's signature for it, without which the viewer isn't given it (main/miniInternalProtocol.js)
    if (/^file:/i.test(data.url)) {
      PDFurl += '&seal=' + ipc.sendSync('localPDFSeal', data.url)
    }
    webviews.update(data.tabId, PDFurl)
  },
  initialize: function () {
    ipc.on('openPDF', PDFViewer.handlePDFOpenEvent)

    // Settings > Browsing > PDF viewer, changed with PDFs already open: they switch to the other viewer
    let viewer // what it was; listen calls at once with the current value, when no tab is open yet
    settings.listen('pdfViewer', function (value) {
      const builtin = value === 'builtin'
      const changed = viewer !== undefined && viewer !== builtin
      viewer = builtin
      if (!changed) return
      tabs.get().forEach(function (tab) {
        if (PDFViewer.isPDFViewer(tab.id)) {
          if (builtin) {
            const source = urlParser.getSourceURL(tab.url)
            // a tab not loaded yet (kept from last time) has no view to send: it just gets the address
            if (webviews.hasViewForTab(tab.id)) webviews.update(tab.id, source)
            else tabs.update(tab.id, { url: source })
          }
        } else if (!builtin && webviews.hasViewForTab(tab.id) && !urlParser.isInternalURL(tab.url) && /^(https?|file):/.test(tab.url)) {
          // the browser's viewer shows a PDF as a document of that type
          webviews.callAsync(tab.id, 'executeJavaScript', 'document.contentType', function (err, type) {
            if (!err && type === 'application/pdf') PDFViewer.handlePDFOpenEvent(null, { url: tab.url, tabId: tab.id })
          })
        }
      })
    })

    // This is a defense-in-depth measure to prevent content inside the viewer page from manipulating the url query parma
    // Without this, if content from origin A escaped the sandbox, it could rewrite the param to origin B, and then fetch cross-origin content from that origin
    webviews.bindEvent('did-navigate-in-page', function (event, url, isMainFrame, frameProcessId, frameRoutingId) {
      if (url.startsWith(PDFViewer.url.base)) {
        console.warn('Resetting PDF viewer because in-page navigation occurred')
        webviews.callAsync(tabs.getSelected(), 'reload')
      }
    })
  }
}

module.exports = PDFViewer
