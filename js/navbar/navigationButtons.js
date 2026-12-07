const webviews = require('webviews.js')

var navigationButtons = {
  container: document.getElementById('toolbar-navigation-buttons'),
  backButton: document.getElementById('back-button'),
  forwardButton: document.getElementById('forward-button'),
  reloadButton: document.getElementById('reload-button'),
  /*
  While the current tab loads, reload is stop (an ×): a click cancels the load. It turns back
  into reload as soon as the page stops loading, however that happens.
  */
  loading: false,
  setLoading: function (loading) {
    navigationButtons.loading = loading
    navigationButtons.reloadButton.classList.toggle('is-loading', loading)
    // stop can always be clicked, even on a tab's first page, before it has one to reload; once
    // stopped, reload goes back to being usable only where there's a page
    if (loading) {
      navigationButtons.reloadButton.disabled = false
    } else {
      // (at startup, before there are tabs, it's left as it is)
      var tab = tabs && tabs.get(tabs.getSelected())
      if (tabs) {
        navigationButtons.reloadButton.disabled = !(tab && tab.url)
      }
    }
    var label = l(loading ? 'stopLoading' : 'reloadPage')
    navigationButtons.reloadButton.title = label
    navigationButtons.reloadButton.setAttribute('aria-label', label)
  },
  update: function () {
    if (!tabs.get(tabs.getSelected()).url) {
      navigationButtons.backButton.disabled = true
      navigationButtons.forwardButton.disabled = true
      navigationButtons.reloadButton.disabled = true
      return
    }
    navigationButtons.reloadButton.disabled = false
    webviews.callAsync(tabs.getSelected(), 'canGoBack', function (err, canGoBack) {
      if (err) {
        return
      }
      navigationButtons.backButton.disabled = !canGoBack
    })
    webviews.callAsync(tabs.getSelected(), 'canGoForward', function (err, canGoForward) {
      if (err) {
        return
      }
      navigationButtons.forwardButton.disabled = !canGoForward
    })
  },
  initialize: function () {
    navigationButtons.container.hidden = false

    navigationButtons.backButton.addEventListener('click', function (e) {
      webviews.goBackIgnoringRedirects(tabs.getSelected())
    })

    navigationButtons.forwardButton.addEventListener('click', function () {
      webviews.callAsync(tabs.getSelected(), 'goForward')
    })

    // reload; with option held, from the server, checking everything cached again
    navigationButtons.reloadButton.addEventListener('click', function (e) {
      var tab = tabs.get(tabs.getSelected())
      if (navigationButtons.loading) {
        webviews.callAsync(tab.id, 'stop')
        navigationButtons.setLoading(false)
        return
      }
      if (tab.url.startsWith(webviews.internalPages.error)) {
        // on the error page, try the page that failed again, as mod+R does
        webviews.update(tab.id, new URL(tab.url).searchParams.get('url'))
      } else {
        webviews.callAsync(tab.id, e.altKey ? 'reloadIgnoringCache' : 'reload')
      }
    })

    tasks.on('tab-selected', this.update)

    // the reload button follows the current tab's loading
    webviews.bindEvent('did-start-loading', function (tabId) {
      if (tabId === tabs.getSelected()) {
        navigationButtons.setLoading(true)
      }
    })
    webviews.bindEvent('did-stop-loading', function (tabId) {
      if (tabId === tabs.getSelected()) {
        navigationButtons.setLoading(false)
      }
    })
    tasks.on('tab-selected', function (id) {
      var tab = tabs.get(id)
      navigationButtons.setLoading(!!(tab && tab.url && tab.loaded === false))
    })
    navigationButtons.setLoading(false)
    webviews.bindEvent('did-navigate', this.update)
    webviews.bindEvent('did-navigate-in-page', this.update)
  }
}

module.exports = navigationButtons
