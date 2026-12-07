/*
Mini's build number: how many commits there are up to the one built (git rev-list --count HEAD), so it
only ever goes up and the same commit always gives the same number, built here or on GitHub (whose
checkout fetches the whole history for it: .github/workflows/release.yml). MINI_BUILD_NUMBER, if
set, is taken instead; with neither, there is none. Shown with the version, as 0.1.0-rc.0 (3453), and
it's the Mac app's own build number (CFBundleVersion).
*/
const { execSync } = require('child_process')
const path = require('path')

module.exports = function buildNumber () {
  if (/^\d+$/.test(process.env.MINI_BUILD_NUMBER || '')) {
    return Number(process.env.MINI_BUILD_NUMBER)
  }
  try {
    const count = execSync('git rev-list --count HEAD', { cwd: path.join(__dirname, '..'), stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
    return /^\d+$/.test(count) ? Number(count) : null
  } catch (e) {
    return null
  }
}
