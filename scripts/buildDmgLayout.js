/*
The Mac disk image's window, as it opens: its layout is Finder's own, kept in the disk's .DS_Store, which only
Finder writes, and only for a window it has open. So it's made here, once, and kept in the repository
(resources/dmg/DS_Store); scripts/buildMac.js copies it into every image, opening nothing.

Run again only after changing the window (its size, the icons' places, the picture's name):
bun run buildDmgLayout. That shows a small stand-in disk in Finder for a moment, lays it out, keeps its
.DS_Store and puts it away. macOS may first ask to let Terminal control Finder (Privacy & Security ›
Automation). The picture itself (resources/dmg/background.html) is drawn by scripts/buildDmgBackground.js,
and needs no new layout unless its size changes.
*/
const fs = require('fs')
const os = require('os')
const path = require('path')
const { execSync } = require('child_process')

const DMG = {
  width: 640, // the window's content, as resources/dmg/background.html
  height: 420,
  iconSize: 112,
  mini: [170, 190], // the icons' centres
  applications: [470, 190]
}
const resources = path.join(__dirname, '../resources/dmg')
const LAYOUT = path.join(resources, 'DS_Store')

// the picture at both sharpnesses in one file, Finder picking the one for the screen; and the layout
function addLayout (folder) {
  fs.mkdirSync(path.join(folder, '.background'), { recursive: true })
  execSync('tiffutil -cathidpicheck ' + JSON.stringify(path.join(resources, 'background.png')) + ' ' +
    JSON.stringify(path.join(resources, 'background@2x.png')) + ' -out ' +
    JSON.stringify(path.join(folder, '.background/background.tiff')), { stdio: 'ignore' })
  fs.copyFileSync(LAYOUT, path.join(folder, '.DS_Store'))
}

function makeLayout () {
  const q = JSON.stringify
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'mini-dmg-layout-'))
  const folder = path.join(work, 'Mini')
  const image = path.join(work, 'layout.dmg')
  // the same items as the real disk, by name: Finder keeps each one's place by its name
  fs.mkdirSync(path.join(folder, 'Mini.app'), { recursive: true })
  fs.symlinkSync('/Applications', path.join(folder, 'Applications'))
  fs.mkdirSync(path.join(folder, '.background'))
  execSync('tiffutil -cathidpicheck ' + q(path.join(resources, 'background.png')) + ' ' + q(path.join(resources, 'background@2x.png')) +
    ' -out ' + q(path.join(folder, '.background/background.tiff')), { stdio: 'ignore' })

  // named Mini, as the real one: the background is found again by the disk's name
  execSync('hdiutil create -volname Mini -fs HFS+ -srcfolder ' + q(folder) + ' -format UDRW -ov ' + q(image), { stdio: 'ignore' })
  const attached = execSync('hdiutil attach -readwrite -noverify -noautoopen ' + q(image), { encoding: 'utf8' })
  const mount = attached.trim().split('\n').pop().split('\t').pop().trim() // /Volumes/Mini, or Mini 1 with another open
  try {
    // found by where it is, not its name, which another disk (an installed Mini's) may share
    const url = 'file://' + encodeURI(mount) + '/'
    const titleBar = 28 // bounds are the window's, title bar and all
    const [left, top] = [200, 120]
    execSync('osascript', {
      input: `
        tell application "Finder"
          tell (first disk whose URL is ${q(url)})
            open
            set current view of container window to icon view
            set toolbar visible of container window to false
            set statusbar visible of container window to false
            set pathbar visible of container window to false
            set bounds of container window to {${left}, ${top}, ${left + DMG.width}, ${top + DMG.height + titleBar}}
            set theOptions to icon view options of container window
            set arrangement of theOptions to not arranged
            set icon size of theOptions to ${DMG.iconSize}
            set text size of theOptions to 13
            set label position of theOptions to bottom
            set shows item info of theOptions to false
            set shows icon preview of theOptions to false
            set background picture of theOptions to file ".background:background.tiff"
            set position of item "Mini.app" of container window to {${DMG.mini.join(', ')}}
            set position of item "Applications" of container window to {${DMG.applications.join(', ')}}
            close
            open
            update without registering applications
            delay 2
            close
          end tell
        end tell`,
      stdio: ['pipe', 'ignore', 'inherit']
    })
    // Finder writes it when it gets to it
    const store = path.join(mount, '.DS_Store')
    const laidOut = () => fs.existsSync(store) && fs.readFileSync(store).includes('Iloc') // the icons' places
    for (let i = 0; i < 40 && !laidOut(); i++) execSync('sleep 0.25')
    if (!laidOut()) throw new Error('Finder didn\'t keep the layout')
    fs.copyFileSync(store, LAYOUT)
    console.log('kept the layout in ' + path.relative(process.cwd(), LAYOUT))
  } finally {
    for (let i = 0; i < 10; i++) { // Finder may still have the disk a moment after closing its window
      try {
        execSync('hdiutil detach ' + q(mount) + (i >= 5 ? ' -force' : ''), { stdio: 'ignore' })
        break
      } catch (e) {
        execSync('sleep 1')
      }
    }
    fs.rmSync(work, { recursive: true, force: true })
  }
}

module.exports = { addLayout }

if (require.main === module) {
  makeLayout()
}
