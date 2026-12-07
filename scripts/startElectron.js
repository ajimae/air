/*
bun run startElectron (bun run start runs it beside the watcher): Mini in development mode. ^C in the terminal
reaches Electron too, and stopping it that way is how a development run ends, not a failure: it exits 0
then, where electron reported the signal and the script runner called it "exited with code 1". Any other
way out (a crash, an error) keeps its own code.
*/
const { spawn } = require('child_process')
const path = require('path')
const electron = require('electron') // in Node, the path to Electron itself

// Electron's fuses first (scripts/setupDevEnv.js)
require('./setupDevEnv.js')().then(function () {
  const child = spawn(electron, ['.', '--development-mode', ...process.argv.slice(2)], {
    cwd: path.join(__dirname, '..'),
    stdio: 'inherit'
  })

  // ^C (or the runner stopping everything) is handed on to Electron, and this waits for it to go
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => { if (!child.killed) child.kill(signal) })
  }

  child.on('exit', function (code, signal) {
    process.exit(signal === 'SIGINT' || signal === 'SIGTERM' ? 0 : (code === null ? 1 : code))
  })
}, function (e) {
  console.error(e)
  process.exit(1)
})
