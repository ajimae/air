const TabList = require('tabState/tab.js')
const TabStack = require('tabRestore.js')

class TaskList {
  constructor () {
    this.tasks = [] // each task is {id, name, tabs: [], tabHistory: TabStack}
    this.events = []
    this.pendingCallbacks = []
    this.pendingCallbackTimeout = null
  }

  on (name, fn) {
    this.events.push({ name, fn })
  }

  /*
  owner: the window a task belongs to (window ids are per run, so it isn't saved). Every window has the
  same list of tasks, but each shows its own: the ones it made or has had open (inWindow). A task goes to a
  window when it's opened there; a window's tasks close with it (js/sessionRestore.js), so a tab moved to a
  new window, and its task, don't stay behind in the window it came from. After a restart, they're all the
  first window's.
  */
  static temporaryProperties = ['selectedInWindow', 'owner']

  emit (name, ...data) {
    this.events.forEach(listener => {
      if (listener.name === name || listener.name === '*') {
        this.pendingCallbacks.push([listener.fn, (listener.name === '*' ? [name] : []).concat(data)])

        // run multiple events in one timeout, since calls to setTimeout() appear to be slow (at least based on timeline data)
        if (!this.pendingCallbackTimeout) {
          this.pendingCallbackTimeout = setTimeout(() => {
            this.pendingCallbacks.forEach(t => t[0].apply(this, t[1]))
            this.pendingCallbacks = []
            this.pendingCallbackTimeout = null
          }, 0)
        }
      }
    })
  }

  add (task = {}, index, emit = true) {
    const newTask = {
      name: task.name || null,
      icon: task.icon || null, // one of js/util/taskIcons.js
      signedOut: task.signedOut || false, // its own cookies and sign-ins, not the ones the other tasks share
      // a private task (a private window's): its tabs all private, one sign-in among them kept only in memory,
      // nothing of it saved, its cookies erased as it closes (js/webviews.js, js/sessionRestore.js)
      private: task.private || false,
      home: task.home || false, // the first task, "Mini", always there (js/browserUI.js, ensureHomeTask)
      tabs: new TabList(task.tabs, this),
      tabHistory: new TabStack(task.tabHistory),
      collapsed: task.collapsed, // this property must stay undefined if it is already (since there is a difference between "explicitly uncollapsed" and "never collapsed")
      id: task.id || String(TaskList.getRandomId()),
      selectedInWindow: task.selectedInWindow || null,
      owner: task.owner || windowId,
      // pages shown side by side (js/splitView.js): [{ id, tabs: [tab ids], sizes: [shares], focused }]
      splits: task.splits || [],
      // its tabs in small windows (js/smallWindow.js): each one's saved state, and where it was in the row
      small: task.small || []
    }

    if (index) {
      this.tasks.splice(index, 0, newTask)
    } else {
      this.tasks.push(newTask)
    }

    if (emit) {
      this.emit('task-added', newTask.id, Object.assign({}, newTask, { tabHistory: task.tabHistory, tabs: task.tabs }), index)
    }

    return newTask.id
  }

  update (id, data, emit=true) {
    let task = this.get(id)

    if (!task) {
      throw new ReferenceError('Attempted to update a task that does not exist.')
    }

    for (var key in data) {
      if (data[key] === undefined) {
        throw new ReferenceError('Key ' + key + ' is undefined.')
      }
      task[key] = data[key]
      if (emit) {
        this.emit('task-updated', id, key, data[key])
      }
    }
  }

  getStringifyableState () {
    return {
      tasks: this.tasks.map(task => Object.assign({}, task, { tabs: task.tabs.getStringifyableState() })).map(function(task) {
        //remove temporary properties from task
        let result = {}
        Object.keys(task)
        .filter(key => !TaskList.temporaryProperties.includes(key))
        .forEach(key => result[key] = task[key])
        return result
      })
    }
  }

  getCopyableState () {
    return {
      tasks: this.tasks.map(task => Object.assign({}, task, {tabs: task.tabs.tabs}))
    }
  }

  get (id) {
    return this.find(task => task.id === id) || null
  }

  getSelected () {
    return this.find(task => task.selectedInWindow === windowId)
  }

  byIndex (index) {
    return this.tasks[index]
  }

  getTaskContainingTab (tabId) {
    return this.find(task => task.tabs.has(tabId)) || null
  }

  getIndex (id) {
    return this.tasks.findIndex(task => task.id === id)
  }

  setSelected (id, emit = true, onWindow=windowId) {
    for (var i = 0; i < this.tasks.length; i++) {
      if (this.tasks[i].selectedInWindow === onWindow) {
        this.tasks[i].selectedInWindow = null
      }
      if (this.tasks[i].id === id) {
        this.tasks[i].selectedInWindow = onWindow
        this.tasks[i].owner = onWindow
      }
    }
    if (onWindow === windowId) {
      window.tabs = this.get(id).tabs
      if (emit) {
        this.emit('task-selected', id)
        if (tabs.getSelected()) {
          this.emit('tab-selected', tabs.getSelected(), id)
        }
      }
    }
  }

  destroy (id, emit = true) {
    const index = this.getIndex(id)

    if (emit) {
    // emit the tab-destroyed event for all tabs in this task
      this.get(id).tabs.forEach(tab => this.emit('tab-destroyed', tab.id, id))

      this.emit('task-destroyed', id)
    }

    if (index < 0) return false

    this.tasks.splice(index, 1)
  
    return index
  }

  getLastActivity (id) {
    var tabs = this.get(id).tabs
    var lastActivity = 0

    for (var i = 0; i < tabs.count(); i++) {
      if (tabs.getAtIndex(i).lastActivity > lastActivity) {
        lastActivity = tabs.getAtIndex(i).lastActivity
      }
    }

    return lastActivity
  }

  // this window's own tasks, in their order (see owner, above). A private window's are only the ones it made
  // (all private): the ones no window has (Mini, the session restored as it opened first) aren't shown in it
  inWindow () {
    if (typeof window !== 'undefined' && window.globalArgs && Object.hasOwn(window.globalArgs, 'private-window')) {
      return this.tasks.filter(task => task.owner === windowId)
    }
    return this.tasks.filter(task => !task.owner || task.owner === windowId)
  }

  // the most recently used first (this window's)
  byRecency () {
    return this.inWindow().sort((a, b) => this.getLastActivity(b.id) - this.getLastActivity(a.id))
  }

  // what a task is called: its own name, or the numbered one that follows its place ("Task 2")
  nameOf (task) {
    if (task.name) {
      return task.name
    }
    // numbered by its place among its own window's tasks
    const own = this.tasks.filter(t => (t.owner || null) === (task.owner || null))
    return l('defaultTaskName').replace('%n', own.findIndex(t => t.id === task.id) + 1)
  }

  // an empty, unnamed task no window has open, the most recently used: one a new window (or a window whose
  // task another has taken) can have rather than making yet another
  spareTask () {
    return this.byRecency().find(task => task.tabs.isEmpty() && !task.selectedInWindow && !task.name) || null
  }

  isCollapsed (id) {
    var task = this.get(id)
    // a task closed while something still refers to it (the task list) isn't collapsed, it's gone
    if (!task) {
      return false
    }
    return task.collapsed || (task.collapsed === undefined && Date.now() - tasks.getLastActivity(task.id) > (7 * 24 * 60 * 60 * 1000))
  }

  getLength () {
    return this.tasks.length
  }

  map (fun) { return this.tasks.map(fun) }

  forEach (fun) { return this.tasks.forEach(fun) }

  indexOf (task) { return this.tasks.indexOf(task) }

  slice (...args) { return this.tasks.slice.apply(this.tasks, args) }

  splice (...args) { return this.tasks.splice.apply(this.tasks, args) }

  filter (...args) { return this.tasks.filter.apply(this.tasks, args) }

  find (filter) {
    for (var i = 0, len = this.tasks.length; i < len; i++) {
      if (filter(this.tasks[i], i, this.tasks)) {
        return this.tasks[i]
      }
    }
  }

  static getRandomId () {
    return Math.round(Math.random() * 100000000000000000)
  }
}

module.exports = TaskList
