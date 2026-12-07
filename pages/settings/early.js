/*
Run before Settings is first drawn, so it opens as it will look: in the theme last seen (the settings
themselves arrive a moment later, and the page would otherwise flash light first in dark mode), and with
no section shown until settingsLayout.js has chosen the one to open at (else every section would show,
then the chosen one take over).
*/
(function () {
  var root = document.documentElement
  root.classList.add('settings-booting')
  try {
    if (localStorage.getItem('darkThemeIsActive') === 'true') {
      root.classList.add('dark-mode', 'dark-theme')
    }
  } catch (e) {}

})()
