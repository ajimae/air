/*
Mini's History and Downloads pages (pages/history, pages/downloads) and the browser UI that answers them
(js/miniPages.js): their requests go through, and the answers and changes come back as messages. Only on
those two pages of Mini's own.
*/
;(function () {
  const page = (window.location.toString().match(/^mini:\/\/app\/pages\/(history|downloads)\//) || [])[1]
  if (!page) return
  window.addEventListener('message', function (e) {
    if (!e.origin.startsWith('mini://') || !e.data || e.data.message !== 'miniPageRequest') return
    ipc.send('miniPageRequest', { page, requestId: e.data.requestId, op: e.data.op, arg: e.data.arg })
  })
  ipc.on('miniPageEvent', function (e, payload) {
    window.postMessage({ message: 'miniPageEvent', event: payload.event, data: payload.data }, window.location.toString())
  })
})()
