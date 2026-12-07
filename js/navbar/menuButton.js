const { ipcRenderer } = require('electron')

var keybindings = require('keybindings.js')
var settings = require('util/settings/settings.js')

var menuButton = document.getElementById('menu-button')

function showSecondaryMenu () {
  var rect = menuButton.getBoundingClientRect()

  ipcRenderer.send('showSecondaryMenu', {
    x: Math.round(rect.left),
    y: Math.round(rect.bottom + 4)
  })
}

function initialize () {
  menuButton.addEventListener('click', function (e) {
    showSecondaryMenu()
  })

  keybindings.defineShortcut('showMenu', function () {
    if (!settings.get('useSeparateTitlebar') && (window.platformType === 'windows' || window.platformType === 'linux')) { showSecondaryMenu() }
  })
}

module.exports = { initialize, showSecondaryMenu }
