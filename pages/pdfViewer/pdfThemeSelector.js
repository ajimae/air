var invertButton = document.getElementById('invert-pdf-button')

// Settings > Browsing > PDF viewer controls: dimmed (the default), or hidden until the pointer is near them
settings.listen('pdfControls', function (value) {
  document.body.setAttribute('data-controls', value === 'hidden' ? 'hidden' : 'dimmed')
})

// Most of this is similar to readerThemeSelector

var metaThemeElement = document.getElementById('meta-theme')

var themeSelectors = document.querySelectorAll('#pdf-look button')

var metaThemeValues = {
  light: '#f1f1f1',
  dark: '#1c1c1c',
  sepia: '#f7e7c7'
}

function isNight () {
  var hours = new Date().getHours()
  return hours > 21 || hours < 6
}

themeSelectors.forEach(function (el) {
  el.addEventListener('click', function () {
    var theme = this.getAttribute('data-theme')
    if (isNight()) {
      settings.set('pdfNightTheme', theme)
    } else {
      settings.set('pdfDayTheme', theme)
    }
    setViewerTheme(theme)
  })
})

function setViewerTheme (theme) {
  themeSelectors.forEach(function (el) {
    el.setAttribute('aria-checked', el.getAttribute('data-theme') === theme)
  })

  metaThemeElement.content = metaThemeValues[theme]

  document.body.setAttribute('theme', theme)

  // inverting the page is for the dark look only
  invertButton.hidden = theme !== 'dark'

  setTimeout(function() {
    document.body.classList.add('theme-loaded')
  }, 16)
}

function initializeViewerTheme() {
  settings.get('darkMode', function (globalDarkModeEnabled) {
    settings.get('pdfDayTheme', function (pdfDayTheme) {
      settings.get('pdfNightTheme', function (pdfNightTheme) {
        if (isNight() && pdfNightTheme) {
          setViewerTheme(pdfNightTheme)
        } else if (!isNight() && pdfDayTheme) {
          setViewerTheme(pdfDayTheme)
        } else if (globalDarkModeEnabled === 1 || globalDarkModeEnabled === true || isNight()) {
          setViewerTheme('dark')
        } else {
          setViewerTheme('light')
        }
      })
    })
  })
}

initializeViewerTheme()

settings.get('PDFInvertColors', function (value) {
  invertButton.setAttribute('aria-checked', value === true)
  document.body.setAttribute('data-invert', value || false)
})

invertButton.addEventListener('click', function () {
  var invert = this.getAttribute('aria-checked') !== 'true'
  this.setAttribute('aria-checked', invert)
  settings.set('PDFInvertColors', invert)
  document.body.setAttribute('data-invert', invert)
})
