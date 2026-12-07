var webviews = require('webviews.js')
var keybindings = require('keybindings.js')
var icons = require('util/icons.js')

var tabAudio = {
  getButton: function (tabId) {
    var button = document.createElement('button')
    button.className = 'tab-icon tab-audio-button'

    button.setAttribute('data-tab', tabId)
    button.setAttribute('role', 'button')

    button.addEventListener('click', function (e) {
      e.stopPropagation()
      tabAudio.toggleAudio(tabId)
    })

    tabAudio.updateButton(tabId, button)

    return button
  },
  updateButton: function (tabId, button) {
    var button = button || document.querySelector('.tab-audio-button[data-tab="{id}"]'.replace('{id}', tabId))
    var tab = tabs.get(tabId)

    // Mini's fine icons: the speaker, or the speaker crossed out
    var icon = tab.muted ? 'speakerMuted' : (tab.hasAudio ? 'speaker' : null)
    button.hidden = !icon
    if (icon && button.getAttribute('data-icon') !== icon) {
      button.setAttribute('data-icon', icon)
      button.innerHTML = icons.svg(icon)
    }
  },
  toggleAudio: function (tabId) {
    var tab = tabs.get(tabId)
    // can be muted if has audio, can be unmuted if muted
    if (tab.hasAudio || tab.muted) {
      webviews.callAsync(tabId, 'setAudioMuted', !tab.muted)
      tabs.update(tabId, { muted: !tab.muted })
    }
  },
  initialize: function () {
    keybindings.defineShortcut('toggleTabAudio', function () {
      tabAudio.toggleAudio(tabs.getSelected())
    })

    webviews.bindEvent('media-started-playing', function (tabId) {
      tabs.update(tabId, { hasAudio: true })
    })
    webviews.bindEvent('media-paused', function (tabId) {
      tabs.update(tabId, { hasAudio: false })
    })
  }
}

tabAudio.initialize()

module.exports = tabAudio
