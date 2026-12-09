/*
Find in Page (⌘F). The card it's typed into floats over the page at its top right (main/miniFindBar.js,
pages/findBar), so the page keeps its whole height; the finding is done here, from what the card says is
typed and pressed, and the count goes back to it.
*/
var webviews = require('webviews.js')
var keybindings = require('keybindings.js')
var PDFViewer = require('pdfViewer.js')
var { ipcRenderer } = require('electron')

var findinpage = {
  activeTab: null,
  text: '',
  matches: 0,
  start: function (options) {
    findinpage.activeTab = tabs.getSelected()

    /* special case for PDF viewer */

    if (PDFViewer.isPDFViewer(findinpage.activeTab)) {
      PDFViewer.startFindInPage(findinpage.activeTab)
    }

    findinpage.showCount(null)
    ipcRenderer.send('findBarOpen', {
      value: findinpage.text,
      labels: {
        placeholder: l('searchInPage'),
        previous: l('findPrevious'),
        next: l('findNext'),
        done: l('findDone')
      }
    })

    if (findinpage.text) {
      webviews.callAsync(findinpage.activeTab, 'findInPage', findinpage.text)
    }
  },
  end: function (options) {
    options = options || {}
    var action = options.action || 'keepSelection'

    if (!findinpage.activeTab) {
      return
    }
    ipcRenderer.send('findBarClose')

    webviews.callAsync(findinpage.activeTab, 'stopFindInPage', action)

    /* special case for PDF viewer */
    if (tabs.get(findinpage.activeTab) && PDFViewer.isPDFViewer(findinpage.activeTab)) {
      PDFViewer.endFindInPage(findinpage.activeTab)
    }

    webviews.callAsync(findinpage.activeTab, 'focus')

    findinpage.activeTab = null
  },
  // how many there are, and which is marked: nothing while there's nothing to find, Not found for none
  showCount: function (data) {
    var none = !!data && data.matches === 0 && !!findinpage.text
    var text = ''
    findinpage.matches = data ? data.matches : 0
    if (data && findinpage.text) {
      text = none
        ? l('findNotFound')
        : l(data.matches === 1 ? 'findMatchesSingular' : 'findMatchesPlural').replace('%i', data.activeMatchOrdinal).replace('%t', data.matches)
    }
    ipcRenderer.send('findBarCount', { text: text, none: none, disabled: findinpage.matches < 2 })
  },
  step: function (forward) {
    if (!findinpage.activeTab || !findinpage.text) return
    webviews.callAsync(findinpage.activeTab, 'findInPage', [findinpage.text, {
      forward: forward,
      findNext: false
    }])
  }
}

// what's typed and pressed in the card
ipcRenderer.on('findBarEvent', function (e, data) {
  if (!findinpage.activeTab) return
  if (data.type === 'input') {
    findinpage.text = data.text
    if (data.text) {
      webviews.callAsync(findinpage.activeTab, 'findInPage', data.text)
    } else {
      webviews.callAsync(findinpage.activeTab, 'stopFindInPage', 'clearSelection')
      findinpage.showCount(null)
    }
  } else if (data.type === 'step') {
    findinpage.step(data.forward)
  } else if (data.type === 'follow') {
    findinpage.end({ action: 'activateSelection' })
  } else if (data.type === 'close') {
    findinpage.end()
  }
})

webviews.bindEvent('view-hidden', function (tabId) {
  if (tabId === findinpage.activeTab) {
    findinpage.end()
  }
})

tasks.on('tab-selected', function (tabId) {
  if (tabId !== findinpage.activeTab) {
    findinpage.end()
  }
})

webviews.bindEvent('did-start-navigation', function (tabId, url, isInPlace, isMainFrame, frameProcessId, frameRoutingId) {
  if (isMainFrame && !isInPlace && tabId === findinpage.activeTab) {
    findinpage.end()
  }
})

webviews.bindEvent('found-in-page', function (tabId, data) {
  if (data.matches !== undefined && tabId === findinpage.activeTab) {
    findinpage.showCount(data)
  }
})

keybindings.defineShortcut('followLink', function () {
  findinpage.end({ action: 'activateSelection' })
})

keybindings.defineShortcut({ keys: 'esc' }, function (e) {
  findinpage.end()
})

module.exports = findinpage
