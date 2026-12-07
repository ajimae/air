/*
Settings › About: the version (from dist/whatsnew.json, which the build writes) in the line under Mini's
name, and in the issue Send Feedback opens. Then the updates' rows (main/miniUpdater.js).
*/
fetch('../../dist/whatsnew.json')
  .then(response => response.json())
  .then(function (data) {
    const release = (data.releases || [])[0]
    // the version and its build number, as 0.1.0-rc.0 (3453); unreleased work since it says so
    const version = data.version + (data.build ? ' (' + data.build + ')' : '')
    document.getElementById('about-version').textContent = release && release.preRelease
      ? l('ssAboutPreRelease') + ' · ' + version
      : l('ssAboutVersion').replace('%s', version)
    const name = release && release.preRelease ? 'Mini pre-release ' + version : 'Mini ' + version
    const body = '\n\n---\n' + name + ' · ' + navigator.userAgent.replace(/^.*?\(([^)]*)\).*$/, '$1')
    document.getElementById('about-feedback').href = 'https://github.com/minie-labs/mini/issues/new?body=' + encodeURIComponent(body)
  })
  .catch(function () {})

/*
Updates: the line under the row says how it stands, and its button does what comes next: Check Now,
Install (waiting for you), Download… (where Mini can't replace itself), Restart (ready).
*/
const updateLine = document.getElementById('about-update-line')
const updateButton = document.getElementById('about-update-button')
let updateNext = 'check'

function askUpdater (op) {
  window.postMessage({ message: 'updateRequest', op }, window.location.toString())
}

function showUpdate (state) {
  if (!state.supported) {
    updateLine.textContent = l('ssUpdateUnsupported')
    updateButton.hidden = true
    return
  }
  const v = state.version
  const lines = {
    checking: l('ssUpdateChecking'),
    latest: l('ssUpdateLatest').replace('%s', state.current),
    available: l('ssUpdateAvailableLine').replace('%s', v),
    downloading: l('ssUpdateDownloadingLine').replace('%s', v),
    ready: l('ssUpdateReadyLine').replace('%s', v),
    error: l('ssUpdateErrorLine').replace('%s', state.error || '')
  }
  updateLine.textContent = lines[state.state] || l('ssUpdateLooks')
  updateButton.hidden = false
  updateButton.disabled = state.state === 'checking' || state.state === 'downloading'
  if (state.state === 'ready') {
    updateNext = 'restart'
    updateButton.textContent = l('ssAboutRestart')
  } else if (state.state === 'available') {
    updateNext = state.canReplace ? 'fetch' : 'openPage'
    updateButton.textContent = state.canReplace ? l('ssAboutInstall') : l('ssAboutDownload')
  } else {
    updateNext = 'check'
    updateButton.textContent = l('ssAboutCheckNow')
  }
}

window.addEventListener('message', function (e) {
  if (e.origin.startsWith('mini://') && e.data && e.data.message === 'updateState') {
    showUpdate(e.data.state)
  }
})
updateButton.addEventListener('click', () => askUpdater(updateNext))
askUpdater('state')

// on unless turned off, both
const autoInstall = document.getElementById('about-auto-install')
const showReady = document.getElementById('about-show-update')
settings.get('autoInstallUpdates', value => { autoInstall.checked = value !== false })
settings.get('showUpdateReady', value => { showReady.checked = value !== false })
autoInstall.addEventListener('change', () => settings.set('autoInstallUpdates', autoInstall.checked))
showReady.addEventListener('change', () => settings.set('showUpdateReady', showReady.checked))
