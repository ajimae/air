var browserUI = require('browserUI.js')
var tabEditor = require('navbar/tabEditor.js')
var tabState = require('tabState.js')
var settings = require('util/settings/settings.js')
const writeFileAtomic = require('write-file-atomic')

const sessionRestore = {
  savePath: window.globalArgs['user-data-path'] + (platformType === 'windows' ? '\\sessionRestore.json' : '/sessionRestore.json'),
  previousState: null,
  save: function (forceSave, sync) {
    /*
    Every window holds the same tasks (js/tabState/windowSync.js), so one of them saves them: the one used
    last, whether or not it has the focus now (Mini in the background, or quit from the Dock, still saves).
    A window closing (or Mini quitting) saves as it goes (sync), whichever it is: it may already be counted
    as closed, and the last moments before a quit would otherwise be lost.
    */
    if (sync !== true && !ipc.sendSync('isSessionSaver')) {
      return
    }

    var stateString = JSON.stringify(tasks.getStringifyableState())
    var data = {
      version: 2,
      state: JSON.parse(stateString),
      saveTime: Date.now()
    }

    // private tasks leave nothing behind
    data.state.tasks = data.state.tasks.filter(task => !task.private)

    // save all tabs that aren't private

    for (var i = 0; i < data.state.tasks.length; i++) {
      data.state.tasks[i].tabs = data.state.tasks[i].tabs.filter(function (tab) {
        return !tab.private
      })
    }

    //if startupTabOption is "open a new blank task", don't save any tabs in the current task
    if (settings.get('startupTabOption') === 3) {
      for (var i = 0; i < data.state.tasks.length; i++) {
        if (tasks.get(data.state.tasks[i].id).selectedInWindow) { //need to re-fetch the task because temporary properties have been removed
          data.state.tasks[i].tabs = []
          data.state.tasks[i].small = []
        }
      }
    }

    if (forceSave === true || stateString !== sessionRestore.previousState) {
      if (sync === true) {
        writeFileAtomic.sync(sessionRestore.savePath, JSON.stringify(data), {})
      } else {
        writeFileAtomic(sessionRestore.savePath, JSON.stringify(data), {}, function (err) {
          if (err) {
            console.warn(err)
          }
        })
      }
      sessionRestore.previousState = stateString
    }
  },
  restoreFromFile: function () {
    var savedStringData
    try {
      savedStringData = fs.readFileSync(sessionRestore.savePath, 'utf-8')
    } catch (e) {
      console.warn('failed to read session restore data', e)
    }

    var startupConfigOption = settings.get('startupTabOption') || 2
    /*
    1 - reopen last task
    2 - open new task, keep old tabs in background
    3 - discard old tabs and open new task
    */

    try {
      // first run: a new task with an empty tab, ready to type in
      if (!savedStringData) {
        tasks.setSelected(tasks.add()) // create a new task
        browserUI.addTab(tasks.getSelected().tabs.add())
        return
      }

      var data = JSON.parse(savedStringData)

      // the data isn't restorable
      if ((data.version && data.version !== 2) || (data.state && data.state.tasks && data.state.tasks.length === 0)) {
        tasks.setSelected(tasks.add())

        browserUI.addTab(tasks.getSelected().tabs.add())
        return
      }

      // add the saved tasks

      data.state.tasks.forEach(function (task) {
        // Mini's own pages, one tab each in a task (js/browserUI.js): any second one saved before isn't brought back
        var restoredPages = new Set()
        // internal pages saved under the legacy min:// scheme come back under mini://
        task.tabs.forEach(function (tab) {
          if (tab.url && tab.url.startsWith('min://')) {
            tab.url = 'mini://' + tab.url.substring('min://'.length)
          }
        })
        task.tabs = task.tabs.filter(function (tab) {
          var page = browserUI.singlePageName(tab.url)
          if (page && restoredPages.has(page)) return false
          if (page) restoredPages.add(page)
          return true
        })
        /*
        Its tabs that were in small windows (js/smallWindow.js) back in its row, where they were: Mini quit, or
        stopped, with them open. Not one still open in a small window now (Mini's windows all closed meanwhile,
        on the Mac, and one opened again).
        */
        var stillSmall = task.small && task.small.length ? ipc.sendSync('smallWindowsOpen') || [] : []
        ;(task.small || []).slice().sort((a, b) => (a.smallIndex || 0) - (b.smallIndex || 0)).forEach(function (kept) {
          if (stillSmall.includes(kept.id) || task.tabs.some(tab => tab.id === kept.id)) return
          var back = Object.assign({}, kept, { selected: false })
          delete back.smallIndex
          task.tabs.splice(Math.min(Number.isInteger(kept.smallIndex) ? kept.smallIndex : task.tabs.length, task.tabs.length), 0, back)
        })
        task.small = (task.small || []).filter(kept => stillSmall.includes(kept.id))
        // the tab it was on, if that was one of them: its last tab instead
        if (task.tabs.length > 0 && !task.tabs.some(tab => tab.selected)) {
          task.tabs[task.tabs.length - 1].selected = true
        }
        // restore the task item
        tasks.add(task)

        /*
        If the task contained only private tabs, none of the tabs will be contained in the session restore data, but tasks must always have at least 1 tab, so create a new empty tab if the task doesn't have any.
        */
        if (task.tabs.length === 0) {
          tasks.get(task.id).tabs.add()
        }
      })

      var mostRecentTasks = tasks.byRecency()
      if (mostRecentTasks.length > 0) {
        tasks.setSelected(mostRecentTasks[0].id)
      }

      // switch to the previously selected tasks

      // opened for something (Mini -s, a link; main/main.js --opening): it goes in the task you were last in
      var opening = Object.hasOwn(window.globalArgs, 'opening')
      if (tasks.getSelected().tabs.isEmpty() || startupConfigOption === 1 || opening) {
        browserUI.switchToTask(mostRecentTasks[0].id)
        if (tasks.getSelected().tabs.isEmpty() && !opening) {
          tabEditor.show(tasks.getSelected().tabs.getSelected())
        }
      } else {
        window.createdNewTaskOnStartup = true
        // try to reuse a previous empty task
        var lastTask = tasks.byIndex(tasks.getLength() - 1)
        if (lastTask && lastTask.tabs.isEmpty() && !lastTask.name) {
          browserUI.switchToTask(lastTask.id)
          tabEditor.show(lastTask.tabs.getSelected())
        } else if (!browserUI.inPrivateWindow()) {
          // (the first window a private one: it makes its private task itself, in restore)
          browserUI.addTask()
        }
      }

    } catch (e) {
      // an error occured while restoring the session data

      console.error('restoring session failed: ', e)

      var backupSavePath = require('path').join(window.globalArgs['user-data-path'], 'sessionRestoreBackup-' + Date.now() + '.json')

      writeFileAtomic.sync(backupSavePath, savedStringData, {})

      // destroy any tabs that were created during the restore attempt
      tabState.initialize()

      // create a new tab with an explanation of what happened
      var newTask = tasks.add()
      var newSessionErrorTab = tasks.get(newTask).tabs.add({
        url: 'mini://app/pages/sessionRestoreError/index.html?backupLoc=' + encodeURIComponent(backupSavePath)
      })

      browserUI.switchToTask(newTask)
      browserUI.switchToTab(newSessionErrorTab)

    }
  },
  syncWithWindow: function () {
    const data = ipc.sendSync('request-tab-state')

    data.tasks.forEach(function (task) {
      // restore the task item
      tasks.add(task, undefined, false)
    })

    if (Object.hasOwn(window.globalArgs, 'initial-task')) {
      browserUI.switchToTask(window.globalArgs['initial-task'])
      return
    }

    // New Private Window (main/menu.js): its private task alone, no ordinary one beside it to browse in by mistake
    if (Object.hasOwn(window.globalArgs, 'private-window')) {
      sessionRestore.addPrivateWindowTask()
      return
    }

    // an empty task no window has, or a new one, in this window: with the house, unless it has an icon already
    var spare = tasks.spareTask()
    if (spare) {
      if (!spare.icon) {
        tasks.update(spare.id, { icon: 'house' })
      }
      browserUI.switchToTask(spare.id)
      tabEditor.show(tasks.getSelected().tabs.getSelected())
    } else {
      browserUI.addTask({ icon: 'house' })
    }
  },
  // a private window's task: private, named so, in front
  addPrivateWindowTask: function () {
    browserUI.addTask({ private: true, name: l('privateTaskName'), icon: 'house' })
  },
  restore: function () {
    if (Object.hasOwn(window.globalArgs, 'initial-window')) {
      sessionRestore.restoreFromFile()
      // Mini, the first task, always there
      browserUI.ensureHomeTask()
    } else {
      sessionRestore.syncWithWindow()
    }
    /*
    The first window being a private one (on the Mac, every window closed and New Private Window chosen): the
    session is read and kept as ever, but none of it is this window's. It waits, owned by no window, for the next
    ordinary one (tabState/task.js, inWindow), and the private window has its private task alone: an ordinary
    task in it, browsed in by mistake, would be kept.
    */
    if (Object.hasOwn(window.globalArgs, 'initial-window') && Object.hasOwn(window.globalArgs, 'private-window')) {
      tasks.forEach(function (task) {
        if (task.owner) {
          tasks.update(task.id, { owner: null })
        }
      })
      sessionRestore.addPrivateWindowTask()
    }
    // (a new window used to open on the list of tasks; there's no such list now)
  },
  initialize: function () {
    setInterval(sessionRestore.save, 30000)

    window.onbeforeunload = function (e) {
      sessionRestore.save(true, true)
      //workaround for notifying the other windows that the task open in this window isn't open anymore.
      //This should ideally be done in windowSync, but it needs to run synchronously, which windowSync doesn't
      ipc.send('tab-state-change', [
        ['task-updated', tasks.getSelected().id, 'selectedInWindow', null]
      ])
      /*
      A window's own tasks close with it (tabState/task.js, owner), as a window's tabs do in any browser: a tab
      moved to a new window, and the task it went with, don't stay behind in the other windows. Mini (the home
      task) isn't closed: it goes back to the others. Main passes this on only when a window closes on its own,
      not as Mini quits (every window closes then, and the tasks are kept for next time).
      */
      const events = []
      const tabIds = []
      tasks.forEach(function (task) {
        if (task.owner !== windowId) {
          return
        }
        // a private task's cookies and sign-ins go with it
        if (task.private) {
          ipc.invoke('clearTaskStorage', require('webviews.js').privateTaskPartition(task.id))
        }
        if (task.home) {
          events.push(['task-updated', task.id, 'owner', null])
        } else {
          events.push(['task-destroyed', task.id])
          task.tabs.forEach(tab => tabIds.push(tab.id))
        }
      })
      if (events.length) {
        ipc.send('window-tasks-closing', { events, tabIds })
      }
    }

    ipc.on('read-tab-state', function (e, requestId) {
      ipc.send('return-tab-state', tasks.getCopyableState(), requestId)
    })
  }
}

module.exports = sessionRestore
