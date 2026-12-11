/*
The icons a task can wear, after the ones Search offers its spaces: grouped as work, thinking, leisure
and life, drawn like Mini's other icons (Hugeicons' Stroke Rounded, js/util/iconDrawings.js: task:<id>).

A task without an icon of its own (made before tasks had icons) shows a house if it's the first and a
briefcase otherwise; a new task gets the first icon no other task is wearing.
*/

const list = [
  // work
  { id: 'briefcase', name: 'Work' },
  { id: 'building', name: 'Office' },
  { id: 'desktop', name: 'Desktop' },
  { id: 'laptop', name: 'Laptop' },
  { id: 'code', name: 'Code' },
  { id: 'terminal', name: 'Terminal' },
  // thinking
  { id: 'sparkles', name: 'AI' },
  { id: 'brain', name: 'Thinking' },
  { id: 'lightbulb', name: 'Ideas' },
  { id: 'gamecontroller', name: 'Games' },
  { id: 'umbrella', name: 'Leisure' },
  { id: 'cup', name: 'Café' },
  // leisure
  { id: 'music', name: 'Music' },
  { id: 'film', name: 'Film' },
  { id: 'palette', name: 'Art' },
  { id: 'camera', name: 'Photos' },
  { id: 'house', name: 'Home' },
  { id: 'book', name: 'Reading' },
  // life
  { id: 'graduation', name: 'Studies' },
  { id: 'cart', name: 'Shopping' },
  { id: 'airplane', name: 'Travel' },
  { id: 'dumbbell', name: 'Sport' },
  { id: 'leaf', name: 'Nature' },
  { id: 'heart', name: 'Personal' }
]

const drawings = require('util/iconDrawings.js')
list.forEach(icon => { icon.path = drawings['task:' + icon.id] })

const byId = Object.fromEntries(list.map(icon => [icon.id, icon]))
// a private task's own, never one to choose: it tells private tasks from the rest at a glance
byId.private = { id: 'private', name: 'Private', path: drawings['task:private'] }

function svg (id) {
  const icon = byId[id] || byId.briefcase
  return '<svg class="fine-icon" viewBox="0 0 24 24" aria-hidden="true">' + icon.path + '</svg>'
}

// the icon a task shows: its own, or a house for the first and a briefcase for the rest
function iconOf (task, index) {
  if (task && task.private) {
    return 'private'
  }
  if (task && byId[task.icon]) {
    return task.icon
  }
  return index === 0 ? 'house' : 'briefcase'
}

// for a new task: the first icon no task is wearing yet
function freeIcon (taskList) {
  const used = new Set()
  taskList.forEach((task, index) => used.add(iconOf(task, index)))
  const free = list.find(icon => !used.has(icon.id))
  return free ? free.id : 'briefcase'
}

// any icon by its id, the private one included
function get (id) {
  return byId[id] || byId.briefcase
}

module.exports = { list, svg, iconOf, freeIcon, get }
