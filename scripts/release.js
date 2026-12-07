/*
A release: bun run release -- 0.1.0-rc.3 [--push]

The version is semantic, and either a release candidate, 0.1.0-rc.0, 0.1.0-rc.1…, published as a
pre-release (a Mini on a candidate takes the next one), or a general release, 0.1.0. It must come after
every version tagged so far.

The changelog's Unreleased becomes "Mini 0.1.0-rc.3 (7 December 2026)", package.json takes the version,
What's New is built again, and that's committed as "Mini 0.1.0-rc.3" and tagged v0.1.0-rc.3. With --push,
the commit and the tag go up, and the tag sets off .github/workflows/release.yml: every package
built and published as that release (a pre-release, for a candidate), which Mini's updater
(main/miniUpdater.js) then finds.

--github-release is the release workflow's, for a release made on GitHub's Releases page (a new tag on
main's newest commit): the same commit is made on main, the tag is moved onto it, and both go up. The
workflow then builds that commit and attaches the packages to the release.
*/
const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

const root = path.resolve(__dirname, '..')
const run = (cmd) => execSync(cmd, { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim()
const fail = (message) => { console.error('release: ' + message); process.exit(1) }

const version = process.argv.slice(2).find(a => !a.startsWith('--'))
const fromGitHub = process.argv.includes('--github-release')
const push = process.argv.includes('--push') || fromGitHub
if (!version || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-rc\.(0|[1-9]\d*))?$/.test(version)) {
  fail('give the version as semantic versioning: 0.1.0-rc.0, 0.1.0-rc.1… or 0.1.0')
}

if (run('git status --porcelain')) fail('commit or put away what is changed first')
// from main only, and main as GitHub has it or ahead of it: the release workflow builds only a tag on main
if (run('git rev-parse --abbrev-ref HEAD') !== 'main') fail('releases are made from main only')
run('git fetch --quiet origin main')
try {
  run('git merge-base --is-ancestor origin/main HEAD')
} catch (e) {
  fail('main is behind GitHub\'s: pull first')
}
if (fromGitHub) {
  // the tag made with the release on GitHub: on main's newest commit, which this version's commit follows
  if (!run('git tag -l v' + version)) fail('v' + version + ' is not tagged')
  if (run('git rev-parse v' + version + '^{commit}') !== run('git rev-parse HEAD')) {
    fail('v' + version + ' must be on main\'s newest commit: make the release with its tag on main')
  }
} else if (run('git tag -l v' + version)) {
  fail('v' + version + ' is already tagged')
}

const packageFile = path.join(root, 'package.json')
const pkg = JSON.parse(fs.readFileSync(packageFile, 'utf8'))
// semver order: 0.1.0-rc.9 < 0.1.0-rc.10 < 0.1.0
function newer (a, b) {
  const parse = v => { const [m, pre] = v.replace(/^v/, '').split('-'); return { m: m.split('.').map(Number), pre } }
  const x = parse(a)
  const y = parse(b)
  for (let i = 0; i < 3; i++) if (x.m[i] !== y.m[i]) return x.m[i] > y.m[i]
  if (!x.pre !== !y.pre) return !x.pre
  return !!x.pre && x.pre.localeCompare(y.pre, undefined, { numeric: true }) > 0
}
// after every version tagged so far
const tagged = run('git tag -l "v*"').split('\n').filter(Boolean).filter(t => t !== 'v' + version)
const last = tagged.sort((a, b) => newer(a, b) ? -1 : 1)[0]
if (last && !newer(version, last)) fail(version + ' is not after ' + last)

const changelogFile = path.join(root, 'CHANGELOG.md')
const changelog = fs.readFileSync(changelogFile, 'utf8')
if (!/^## Unreleased$/m.test(changelog)) fail('the changelog has no Unreleased section to release')
const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
fs.writeFileSync(changelogFile, changelog.replace(/^## Unreleased$/m, '## Mini ' + version + ' (' + date + ')'))

pkg.version = version
fs.writeFileSync(packageFile, JSON.stringify(pkg, null, 2) + '\n')

// What's New (dist/) is built here to be sure it reads; on GitHub the packages' builds make it
if (!fromGitHub) execSync('bun run build', { cwd: root, stdio: 'inherit' })
run('git add package.json CHANGELOG.md')
run('git commit -m "Mini ' + version + '"')
run('git tag ' + (fromGitHub ? '-f ' : '') + '-a v' + version + ' -m "Mini ' + version + '"')
console.log('\nMini ' + version + ' committed and tagged v' + version + '.')

if (fromGitHub) {
  execSync('git push origin main', { cwd: root, stdio: 'inherit' })
  execSync('git push --force origin v' + version, { cwd: root, stdio: 'inherit' })
  console.log('Pushed, and v' + version + ' moved onto it.')
} else if (push) {
  execSync('git push origin main v' + version, { cwd: root, stdio: 'inherit' })
  console.log('Pushed: the release workflow builds and publishes it.')
} else {
  console.log('To publish it: git push origin main v' + version)
}
