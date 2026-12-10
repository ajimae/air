/*
Draws the disk image's background (resources/dmg/background.html) into resources/dmg/background.png and
background@2x.png, the pictures scripts/buildMac.js puts behind the icons. Run with Electron, after changing
the page: bun run buildDmgBackground. The pictures are kept in the repository, so a build needn't draw them.
*/
const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const path = require('path')

const WIDTH = 640
const HEIGHT = 420
const dir = path.join(__dirname, '../resources/dmg')

async function draw (scale, file) {
  const win = new BrowserWindow({
    width: WIDTH * scale,
    height: HEIGHT * scale,
    show: false,
    frame: false,
    useContentSize: true,
    webPreferences: { offscreen: true }
  })
  await win.loadFile(path.join(dir, 'background.html'))
  win.webContents.setZoomFactor(scale)
  await new Promise(resolve => setTimeout(resolve, 500)) // fonts and the first paint
  const image = await win.webContents.capturePage({ x: 0, y: 0, width: WIDTH * scale, height: HEIGHT * scale })
  const png = image.resize({ width: WIDTH * scale, height: HEIGHT * scale }).toPNG()
  fs.writeFileSync(path.join(dir, file), png)
  console.log('drew ' + file + ' (' + WIDTH * scale + ' x ' + HEIGHT * scale + ')')
  win.destroy()
}

app.on('window-all-closed', function () {}) // drawn one after another: not done when the first is

app.whenReady().then(async function () {
  try {
    await draw(1, 'background.png')
    await draw(2, 'background@2x.png')
  } catch (e) {
    console.error(e)
    process.exitCode = 1
  }
  app.quit()
})
