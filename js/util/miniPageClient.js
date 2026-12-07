/*
For the History and Downloads pages (pages/history, pages/downloads): asking the browser UI (js/miniPages.js,
through js/preload/miniPages.js) and hearing back. ask(op, arg) is answered with a promise; onPageEvent(fn)
hears the rest ('changed').
*/
;(function () {
  let next = 0
  const waiting = {}
  const listeners = []
  window.ask = function (op, arg) {
    const requestId = ++next
    return new Promise(function (resolve, reject) {
      waiting[requestId] = { resolve, reject }
      window.postMessage({ message: 'miniPageRequest', requestId, op, arg }, location.href)
    })
  }
  window.onPageEvent = fn => listeners.push(fn)
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.message !== 'miniPageEvent') return
    const { event, data } = e.data
    if (event === 'result') {
      const request = waiting[data.requestId]
      if (!request) return
      delete waiting[data.requestId]
      data.error ? request.reject(new Error(data.error)) : request.resolve(data.result)
    } else {
      listeners.forEach(fn => fn(event, data))
    }
  })
  // the day a time is in, said as people say it: Today, Yesterday, Monday 7 December
  window.dayLabel = function (time) {
    const d = new Date(time)
    const today = new Date()
    const startOf = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
    const days = Math.round((startOf(today) - startOf(d)) / 86400000)
    if (days === 0) return l('historyToday')
    if (days === 1) return l('historyYesterday')
    return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' })
  }
  window.timeLabel = time => new Date(time).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  window.hostOf = function (url) {
    try { return new URL(url).hostname.replace(/^www\./, '') } catch (e) { return '' }
  }
})()
