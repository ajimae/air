/*
Whether you're somewhere private now: a private task (New Private Window, New Private Task), or a private tab in
any task. There, your history isn't shown: not in the address field's suggestions, not with !history, and the
History page doesn't open (js/searchbar/placesPlugin.js, placeSuggestionsPlugin.js, historyViewer.js,
js/browserUI.js). Bookmarks are still there.
*/
module.exports = function inPrivate () {
  const task = tasks.getSelected()
  if (!task) return false
  if (task.private) return true
  const tab = task.tabs.get(task.tabs.getSelected())
  return !!(tab && tab.private)
}
