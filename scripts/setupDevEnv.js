/*
The development Electron's fuses, as a package's (createPackage.js; these should match): flipped on Linux
only, as Mac and Windows packages keep castLabs' own for VMP signing. Run by startElectron.js before each
development run, not at install: bun runs a package's own postinstall beside its dependencies', so it read
castLabs' Electron (package.json) before that had downloaded, its path.txt still the Mac one their repo
ships, and every install off a Mac failed. Only when the fuse isn't flipped already.
*/
const { flipFuses, getCurrentFuseWire, FuseVersion, FuseV1Options, FuseState } = require('@electron/fuses')

module.exports = async function setupDevEnv () {
  if (process.platform !== 'linux') return
  const electron = require('electron')
  const wire = await getCurrentFuseWire(electron)
  if (wire[FuseV1Options.GrantFileProtocolExtraPrivileges] === FuseState.DISABLE) return
  await flipFuses(electron, {
    version: FuseVersion.V1,
    [FuseV1Options.GrantFileProtocolExtraPrivileges]: false
  })
}

if (require.main === module) module.exports()
