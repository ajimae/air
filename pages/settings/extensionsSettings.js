/*
Settings > Extensions (main/extensions.js does the work; its page's preload carries the messages).
Adding from the Chrome Web Store (a pasted link or id), bringing them over from another browser, the list
(each with its icon, version and source, a ... menu and an on/off switch), loading an unpacked folder, and
the Safari extensions inside apps.
*/
(function () {
  const section = document.querySelector('[data-page="extensions"]')
  if (!section) {
    return
  }

  // ---- talking to the main process ----

  let nextRequest = 1
  const pending = new Map()
  function ask (op, arg) {
    return new Promise(function (resolve, reject) {
      const requestId = nextRequest++
      pending.set(requestId, { resolve, reject })
      window.postMessage({ message: 'extensionsRequest', requestId, op, arg }, window.location.toString())
    })
  }
  window.addEventListener('message', function (e) {
    if (!e.data || e.origin !== window.location.origin) {
      return
    }
    if (e.data.message === 'extensionsResult' && pending.has(e.data.requestId)) {
      const { resolve, reject } = pending.get(e.data.requestId)
      pending.delete(e.data.requestId)
      if (e.data.error) {
        reject(new Error(e.data.error))
      } else {
        resolve(e.data.result)
      }
    }
    if (e.data.message === 'extensionsChanged') {
      render(e.data.list)
    }
  })

  // ---- adding from the Chrome Web Store ----

  const form = document.getElementById('ext-add-form')
  const field = document.getElementById('ext-add-field')
  const addButton = document.getElementById('ext-add-button')
  const note = document.getElementById('ext-add-note')
  const noteText = l('ssExtStoreNote')
  field.placeholder = l('ssExtPastePlaceholder')

  function idIn (text) {
    const m = /(?:^|[^a-p])([a-p]{32})(?:[^a-p]|$)/.exec(text.trim())
    return m ? m[1] : null
  }
  function say (text, kind) {
    note.textContent = text || noteText
    note.classList.toggle('error', kind === 'error')
    note.classList.toggle('done', kind === 'done')
  }
  field.addEventListener('input', function () {
    addButton.disabled = !idIn(field.value)
    say()
  })
  form.addEventListener('submit', async function (e) {
    e.preventDefault()
    if (!idIn(field.value)) {
      return
    }
    addButton.disabled = true
    field.disabled = true
    say(l('ssExtAdding'))
    try {
      await ask('install', field.value)
      field.value = ''
      say(l('ssExtAdded'), 'done')
    } catch (error) {
      say(error.message || l('ssExtCouldNotAdd'), 'error')
      addButton.disabled = false
    }
    field.disabled = false
  })

  // ---- from another browser, unpacked, Safari ----

  async function busy (button, work) {
    button.disabled = true
    try {
      await work()
    } catch (error) {
      say(error.message, 'error')
    }
    button.disabled = false
  }
  const bringOver = document.getElementById('ext-bring-over')
  bringOver.addEventListener('click', () => busy(bringOver, () => ask('bringOver')))

  const unpacked = document.getElementById('ext-load-unpacked')
  unpacked.addEventListener('click', () => busy(unpacked, () => ask('loadUnpacked')))

  const safari = document.getElementById('checkbox-safari-extensions')
  ask('safariOn').then(on => { safari.checked = on === true }, () => {})
  safari.addEventListener('change', function () {
    const on = safari.checked
    busy(safari, () => ask('setSafari', on))
  })

  // ---- the list ----

  const list = document.getElementById('ext-list')
  const privateNote = document.getElementById('ext-private-note')
  const sourceNames = { store: 'ssExtFromStore', unpacked: 'ssExtFromFolder', safari: 'ssExtFromSafari' }
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  function row (ext) {
    const el = document.createElement('div')
    el.className = 'ext-row'
    el.dataset.id = ext.id

    const icon = document.createElement('div')
    icon.className = 'ext-icon'
    if (ext.icon) {
      const img = document.createElement('img')
      img.src = ext.icon
      img.alt = ''
      icon.appendChild(img)
    } else {
      icon.textContent = (ext.name || '?').charAt(0).toUpperCase()
    }

    const text = document.createElement('div')
    text.className = 'ext-text'
    const name = document.createElement('div')
    name.className = 'ext-name'
    name.textContent = ext.name
    const meta = document.createElement('div')
    meta.className = 'ext-meta'
    meta.textContent = [ext.version ? l('ssExtVersion').replace('%v', ext.version) : '', l(sourceNames[ext.source] || 'ssExtFromFolder')].filter(Boolean).join(' · ')
    text.append(name, meta)

    const more = document.createElement('button')
    more.type = 'button'
    more.className = 'ext-more'
    more.setAttribute('aria-label', l('ssExtMore'))
    more.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5V12M18 12.5V12M12 12.5V12M7 12.5C7 11.95 6.56 11.5 6 11.5C5.45 11.5 5 11.95 5 12.5C5 13.05 5.45 13.5 6 13.5C6.56 13.5 7 13.05 7 12.5ZM19 12.5C19 11.95 18.56 11.5 18 11.5C17.45 11.5 17 11.95 17 12.5C17 13.05 17.45 13.5 18 13.5C18.56 13.5 19 13.05 19 12.5ZM13 12.5C13 11.95 12.56 11.5 12 11.5C11.45 11.5 11 11.95 11 12.5C11 13.05 11.45 13.5 12 13.5C12.56 13.5 13 13.05 13 12.5Z"/></svg>'
    more.addEventListener('click', function (e) {
      e.stopPropagation()
      openMenu(ext, more)
    })

    const toggle = document.createElement('input')
    toggle.type = 'checkbox'
    toggle.className = 'switch'
    toggle.checked = ext.enabled
    toggle.setAttribute('aria-label', ext.name)
    toggle.addEventListener('change', function () {
      toggle.disabled = true
      el.classList.toggle('off', !toggle.checked)
      ask('setEnabled', { id: ext.id, enabled: toggle.checked }).catch(error => say(error.message, 'error')).finally(() => { toggle.disabled = false })
    })

    el.classList.toggle('off', !ext.enabled)
    el.append(icon, text, more, toggle)
    return el
  }

  let shownIds = null
  function render (extensions) {
    closeMenu()
    const ids = extensions.map(e => e.id)
    const before = shownIds
    shownIds = ids
    list.replaceChildren()
    if (extensions.length === 0) {
      const empty = document.createElement('div')
      empty.className = 'ext-empty'
      empty.textContent = l('ssExtNone')
      list.appendChild(empty)
    }
    extensions.forEach(function (ext) {
      const el = row(ext)
      list.appendChild(el)
      // one just added eases in
      if (before && !before.includes(ext.id) && !reduceMotion.matches) {
        el.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
      }
    })
    privateNote.hidden = extensions.length === 0
  }

  // ---- an extension's ... menu ----

  let menu = null
  function closeMenu () {
    if (menu) {
      const m = menu
      menu = null
      if (reduceMotion.matches) {
        m.remove()
      } else {
        // as Mini's popovers go (js/util/popoverMotion.js): a short fade, held at its end until it's gone
        m.style.willChange = 'opacity, transform'
        m.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.98)' }], { duration: 150, easing: 'cubic-bezier(0.4, 0, 0.6, 1)', fill: 'forwards' }).finished.then(() => m.remove(), () => m.remove())
      }
    }
  }
  function openMenu (ext, anchor) {
    closeMenu()
    menu = document.createElement('div')
    menu.className = 'ext-menu'
    const item = function (label, action, options = {}) {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'ext-menu-item' + (options.danger ? ' danger' : '') + (options.checked ? ' checked' : '')
      b.textContent = label
      b.addEventListener('click', async function () {
        closeMenu()
        try {
          await action()
        } catch (error) {
          say(error.message, 'error')
        }
      })
      menu.appendChild(b)
    }
    if (ext.storeURL) {
      item(l('ssExtDetails'), () => window.open(ext.storeURL, '_blank'))
    }
    if (ext.source !== 'store') {
      item(l('ssExtReload'), () => ask('reload', ext.id))
    }
    if (ext.source !== 'safari') {
      item(l('ssExtRemove'), () => ask('remove', ext.id), { danger: true })
    }
    document.body.appendChild(menu)
    const r = anchor.getBoundingClientRect()
    menu.style.top = (r.bottom + window.scrollY + 6) + 'px'
    menu.style.left = Math.max(12, r.right + window.scrollX - menu.offsetWidth) + 'px'
    if (!reduceMotion.matches) {
      // and as they come: a fade, growing a little out of its corner by the button
      const m = menu
      m.style.transformOrigin = 'top right'
      m.style.willChange = 'opacity, transform'
      m.animate([{ opacity: 0, transform: 'scale(0.94)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }).finished.then(() => { m.style.willChange = '' }, () => {})
    }
  }
  document.addEventListener('click', function (e) {
    if (menu && !menu.contains(e.target)) closeMenu()
  })
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeMenu()
  })
  document.getElementById('settings-content').addEventListener('scroll', closeMenu, { passive: true })

  ask('list').then(render, function () {})
})()
