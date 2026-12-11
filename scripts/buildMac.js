const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')
const archiver = require('archiver')
const builder = require('electron-builder')
const Arch = builder.Arch

const packageFile = require('./../package.json')
const version = packageFile.version
const platform = process.argv.find(arg => arg.match('platform')).split('=')[1]
// --dmg: a disk image to install from (bun run buildMacArmDmg, buildMacIntelDmg) instead of the zip
const asDmg = process.argv.includes('--dmg')
// --sign: signed with your own certificate (bun run buildMacArmSigned, buildMacIntelSigned) instead of ad hoc
const signed = process.argv.includes('--sign')

/*
The certificate to sign with: MINI_SIGN_IDENTITY (its name, or its SHA-1 as `security find-identity -v -p
codesigning` lists it), or else the first Developer ID Application certificate in the keychain, or else the
first Apple Development one. Signed so, a build is the same app to macOS from one build to the next: the
keychain's "Always Allow" (Mini's passwords and cookies) and System Settings' permissions hold across
rebuilds, where an ad hoc build is a new app each time and is asked again.
*/
function signingIdentity () {
  if (process.env.MINI_SIGN_IDENTITY) {
    return process.env.MINI_SIGN_IDENTITY
  }
  const listed = execSync('security find-identity -v -p codesigning', { encoding: 'utf8' })
  const found = [...listed.matchAll(/^\s*\d+\)\s+([0-9A-F]{40})\s+"([^"]+)"/gm)].map(m => ({ hash: m[1], name: m[2] }))
  const pick = found.find(i => i.name.startsWith('Developer ID Application:')) || found.find(i => i.name.startsWith('Apple Development:'))
  if (!pick) {
    throw new Error('no code signing certificate in the keychain: add one in Xcode › Settings › Accounts, or set MINI_SIGN_IDENTITY')
  }
  console.log('signing with ' + pick.name + ' (' + pick.hash + ')')
  return pick.hash
}

function toArch (platform) {
  switch (platform) {
    case 'x86':
      return Arch.x64
    case 'arm64':
      return Arch.arm64
  }
}

require('./createPackage.js')('mac', { arch: toArch(platform) }).then(function (packagePath) {
  // signed ad hoc, both: Apple Silicon won't run Mini otherwise, and the updater (main/miniUpdater.js) takes
  // only a Mini whose signature holds up
  // (with --sign, your certificate instead: see signingIdentity)
  const identity = signed ? signingIdentity() : '-'
  const app = JSON.stringify(packagePath + '/Mini.app')
  execSync('codesign -s ' + JSON.stringify(identity) + ' -a ' + (platform === 'arm64' ? 'arm64' : 'x86_64') + ' -f --deep ' + app, { stdio: 'inherit' })
  if (signed) {
    execSync('codesign --verify --deep --strict ' + app, { stdio: 'inherit' })
    console.log('signed: ' + packagePath + '/Mini.app')
  }

  /* create output directory if it doesn't exist */

  if (!fs.existsSync('dist/app')) {
    fs.mkdirSync('dist/app')
  }

  if (asDmg) {
    makeDmg(packagePath)
  } else {
    makeZip(packagePath)
  }
})

function makeZip (packagePath) {
  /* create zip file */

  var output = fs.createWriteStream('dist/app/mini-v' + version + '-mac-' + platform + '.zip')
  var archive = archiver('zip', {
    zlib: { level: 9 }
  })

  archive.directory(path.resolve(packagePath, 'Mini.app'), 'Mini.app')

  archive.pipe(output)
  archive.finalize()
}

/*
A disk image to install from, as Mac apps come: Mini and a shortcut to Applications to drag it onto, in a
window laid out for it (a picture behind them with an arrow from one to the other, no toolbar or sidebar).
The layout is Finder's, kept in a .DS_Store: made once by scripts/buildDmgLayout.js and kept in the repository
(resources/dmg/DS_Store), here only copied in, so building opens nothing on screen. The disk is never shown to
Finder while it's made (-nobrowse); the window appears only when the image is opened.
*/
function makeDmg (packagePath) {
  const dmgPath = 'dist/app/mini-v' + version + '-mac-' + platform + '.dmg'
  const work = path.resolve('dist/app/dmg-' + platform)
  const staging = path.join(work, 'Mini')
  const writable = path.join(work, 'writable.dmg')
  const mount = path.join(work, 'mount')
  const q = JSON.stringify
  fs.rmSync(work, { recursive: true, force: true })
  fs.mkdirSync(staging, { recursive: true })
  execSync('ditto ' + q(path.resolve(packagePath, 'Mini.app')) + ' ' + q(path.join(staging, 'Mini.app')))
  fs.symlinkSync('/Applications', path.join(staging, 'Applications'))
  require('./buildDmgLayout.js').addLayout(staging)
  // the disk's own icon, Mini's, as Finder shows it on the desktop and in the sidebar
  fs.copyFileSync(path.resolve('icons/icon.icns'), path.join(staging, '.VolumeIcon.icns'))

  // named Mini: the layout's background is found by the disk's name
  execSync('hdiutil create -volname Mini -fs HFS+ -srcfolder ' + q(staging) + ' -format UDRW -ov ' + q(writable), { stdio: 'inherit' })
  fs.mkdirSync(mount)
  execSync('hdiutil attach -readwrite -noverify -noautoopen -nobrowse -mountpoint ' + q(mount) + ' ' + q(writable), { stdio: 'ignore' })
  try {
    // the disk has a custom icon: the FinderInfo flag (kHasCustomIcon) that has Finder use .VolumeIcon.icns
    execSync('xattr -wx com.apple.FinderInfo 0000000000000000040000000000000000000000000000000000000000000000 ' + q(mount))
    execSync('chmod -Rf go-w ' + q(mount))
  } finally {
    execSync('hdiutil detach ' + q(mount), { stdio: 'ignore' })
  }

  fs.rmSync(dmgPath, { force: true })
  // ULMO: LZMA, about a quarter smaller than zlib's UDZO. macOS 10.15 and later open it; Mini needs 13
  execSync('hdiutil convert ' + q(writable) + ' -format ULMO -o ' + q(dmgPath), { stdio: 'inherit' })
  fs.rmSync(work, { recursive: true, force: true })
  console.log('made ' + dmgPath)
}
