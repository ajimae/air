if (typeof require !== 'undefined') {
  var settings = require('util/settings/settings.js')
}

function rememberTheme (dark) {
  try {
    localStorage.setItem('darkThemeIsActive', dark ? 'true' : 'false')
  } catch (e) {}
  // a page that opened in the remembered theme (pages/settings/early.js): the real one takes over
  if (!dark) {
    document.documentElement.classList.remove('dark-mode', 'dark-theme')
  }
}

function enableDarkMode () {
  rememberTheme(true)
  document.body.classList.add('dark-mode', 'dark-theme')
  window.isDarkMode = true
  requestAnimationFrame(function () {
    window.dispatchEvent(new CustomEvent('themechange'))
  })
}

function disableDarkMode () {
  rememberTheme(false)
  document.body.classList.remove('dark-mode', 'dark-theme')
  window.isDarkMode = false
  requestAnimationFrame(function () {
    window.dispatchEvent(new CustomEvent('themechange'))
  })
}

function initialize () {
  function themeChanged (value) {
    if (value === true) {
      enableDarkMode()
    } else {
      disableDarkMode()
    }
  }
  settings.listen('darkThemeIsActive', themeChanged)
}

if (typeof module !== 'undefined') {
  module.exports = { initialize }
} else {
  initialize()
}
