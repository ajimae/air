const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')
const archiver = require('archiver')
const builder = require('electron-builder')
const Arch = builder.Arch

const packageFile = require('./../package.json')
const version = packageFile.version
const platform = process.argv.find(arg => arg.match('platform')).split('=')[1]
// --dmg: a disk image to install from (npm run buildMacArmDmg, buildMacIntelDmg) instead of the zip
const asDmg = process.argv.includes('--dmg')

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
  execSync('codesign -s - -a ' + (platform === 'arm64' ? 'arm64' : 'x86_64') + ' -f --deep ' + packagePath + '/Mini.app')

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

function makeDmg (packagePath) {
  /*
  A disk image to install from, as Mac apps come: Mini and a shortcut to Applications to drag it onto.
  Made with macOS's own hdiutil, compressed.
  */
  const dmgPath = 'dist/app/mini-v' + version + '-mac-' + platform + '.dmg'
  const staging = path.resolve('dist/app/dmg-' + platform)
  fs.rmSync(staging, { recursive: true, force: true })
  fs.mkdirSync(staging, { recursive: true })
  execSync('ditto ' + JSON.stringify(path.resolve(packagePath, 'Mini.app')) + ' ' + JSON.stringify(path.join(staging, 'Mini.app')))
  fs.symlinkSync('/Applications', path.join(staging, 'Applications'))
  fs.rmSync(dmgPath, { force: true })
  execSync('hdiutil create -volname Mini -srcfolder ' + JSON.stringify(staging) + ' -ov -format UDZO ' + JSON.stringify(dmgPath), { stdio: 'inherit' })
  fs.rmSync(staging, { recursive: true, force: true })
  console.log('made ' + dmgPath)
}
