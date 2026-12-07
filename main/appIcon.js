/*
Settings > Appearance > App icon: Light (a dark mark on a light tile, the one the app is built with) or
Dark (a light mark on a dark tile). Shown in the Dock at once, and again each time Mini starts; Finder
and Launchpad keep the built-in one, as macOS only lets a running app change its Dock icon. On Windows
and Linux, the windows' own icon follows it.
*/
function appIconPath () {
  return __dirname + '/icons/app-icon-' + (settings.get('appIcon') === 'dark' ? 'dark' : 'light') + '.png'
}

function applyAppIcon () {
  const image = nativeImage.createFromPath(appIconPath())
  if (image.isEmpty()) {
    return
  }
  if (process.platform === 'darwin') {
    app.dock.setIcon(image)
  } else {
    BaseWindow.getAllWindows().forEach(function (win) {
      if (!win.isDestroyed()) {
        win.setIcon(image)
      }
    })
  }
}

app.whenReady().then(function () {
  settings.listen('appIcon', applyAppIcon)
})
