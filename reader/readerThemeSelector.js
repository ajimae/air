/*
The article's look, as Search's (Reader.swift, ReaderLook): light, dark, or as the window is (Mini's own
theme, Settings › Appearance), chosen in the corner and kept for the next article. It's on <html>, of this
page and of the article's frame, which each carry both looks (readerUI.css, readerContent.css).
*/
var metaThemeElement = document.getElementById('meta-theme')
var lookButtons = document.querySelectorAll('#reader-look [data-look]')
var currentLook = 'system'

function applyLook (doc, look) {
  if (!doc || !doc.documentElement) return
  if (look === 'system') {
    doc.documentElement.removeAttribute('data-look')
  } else {
    doc.documentElement.setAttribute('data-look', look)
  }
}

function setLook (look) {
  currentLook = (look === 'light' || look === 'dark') ? look : 'system'
  applyLook(document, currentLook)
  if (window.rframe && window.rframe.contentDocument) {
    applyLook(window.rframe.contentDocument, currentLook)
  }
  lookButtons.forEach(function (el) {
    el.setAttribute('aria-checked', el.getAttribute('data-look') === currentLook ? 'true' : 'false')
  })
  // the window's colour around the page follows the article's ground
  metaThemeElement.content = getComputedStyle(document.documentElement).getPropertyValue('--r-ground').trim()
}

// as kept, on the page and (once it's there) on the article
function setReaderTheme () {
  settings.get('readerLook', function (look) {
    setLook(look)
  })
}

setReaderTheme()

lookButtons.forEach(function (el) {
  el.addEventListener('click', function () {
    var look = el.getAttribute('data-look')
    settings.set('readerLook', look)
    setLook(look)
  })
})

// as the window is: the ground's colour changes with it
if (window.matchMedia) {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
    setLook(currentLook)
  })
}
