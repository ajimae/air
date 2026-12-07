// opened in the theme last seen, before the settings arrive (js/util/theme.js), so dark mode doesn't flash light
try {
  if (localStorage.getItem('darkThemeIsActive') === 'true') {
    document.documentElement.classList.add('dark-mode', 'dark-theme')
  }
} catch (e) {}
