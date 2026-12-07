/*
The Bookmarks page (pages/bookmarks) and the browser UI that answers it (js/bookmarksPage.js): its requests
go through, and the answers and changes come back as messages. Only on Mini's own Bookmarks page.
*/
if (window.location.toString().startsWith('mini://app/pages/bookmarks/')) {
  window.addEventListener('message', function (e) {
    if (!e.origin.startsWith('mini://') || !e.data || e.data.message !== 'bookmarksRequest') {
      return
    }
    ipc.send('bookmarksRequest', { requestId: e.data.requestId, op: e.data.op, arg: e.data.arg })
  })
  ipc.on('bookmarksEvent', function (e, payload) {
    window.postMessage({ message: 'bookmarksEvent', event: payload.event, data: payload.data }, window.location.toString())
  })
}
