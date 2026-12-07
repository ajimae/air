let isModalMode = false

const overlay = document.getElementById('overlay')

const modalMode = {
  onDismiss: null,
  enabled: function () {
    return isModalMode
  },
  toggle: function (enabled, listeners = {}) {
    if (enabled && listeners.onDismiss) {
      modalMode.onDismiss = listeners.onDismiss
    }

    if (!enabled) {
      modalMode.onDismiss = null
      // gone: anything it covered can come back (js/navbar/tabEditor.js)
      if (isModalMode) {
        setTimeout(() => document.dispatchEvent(new Event('mini-modal-closed')), 0)
      }
    }

    var opening = enabled && !isModalMode
    isModalMode = enabled
    if (enabled) {
      document.body.classList.add('is-modal-mode')
      // anything already open that it should be over steps aside (js/navbar/tabEditor.js)
      if (opening) document.dispatchEvent(new Event('mini-modal-opened'))
    } else {
      document.body.classList.remove('is-modal-mode')
    }
  }
}

overlay.addEventListener('click', function () {
  if (modalMode.onDismiss) {
    modalMode.onDismiss()
    modalMode.onDismiss = null
  }
})

module.exports = modalMode
