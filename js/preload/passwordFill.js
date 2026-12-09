/**
Logins saved in Mini, offered on the pages they belong to.

Once a page has a login form (an email or username field and a password field, in the page as it
loaded or added later, as most sites' own scripts do), its saved logins are looked up ('password-
autofill', automatic). If there are any, focusing either field shows them in a list under it, as
Safari does; choosing one fills both fields. Nothing shows when nothing is saved. Mini's own logins come
without their passwords: the one chosen is asked for then ('password-autofill-fill'), so a page loading never
reads the keychain (main/keychainService.js).

The key button in a focused login field, and the fill-password shortcut, ask for them too (and may
unlock a password manager to do so): one saved login is filled straight away, several are listed.
*/

// "carbon:password"

const getKeyIcon = () => {
  const keyIcon = '<svg width="22px" height="22px" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 14.5C18.81 14.5 21.5 11.81 21.5 8.5C21.5 5.19 18.81 2.5 15.5 2.5C12.19 2.5 9.5 5.19 9.5 8.5C9.5 9.38 9.69 10.22 10.03 10.97L2.5 18.5V21.5H5.5V19.5H7.5V17.5H9.5L13.03 13.97C13.78 14.31 14.62 14.5 15.5 14.5Z"/><path d="M17.5 6.5L16.5 7.5"/></svg>'

  const keyIconPolicy = trustedTypes.createPolicy('minAutofillTrustedKeyIcon', {
    createHTML: (string) => string
  })

  return keyIconPolicy.createHTML(keyIcon)
}

const keyIcon = getKeyIcon()

// Ref to added unlock button.
var currentUnlockButton = null
var currentAutocompleteList = null

// Creates an unlock button element.
//
// - input: Input element to 'attach' unlock button to.
function createUnlockButton (input) {
  var inputRect = input.getBoundingClientRect()

  // Container.
  var unlockDiv = document.createElement('div')

  // Style.
  unlockDiv.style.width = '20px'
  unlockDiv.style.height = '20px'
  unlockDiv.style.zIndex = 999999999999999

  // Position: at the field's end, and kept there. The page can move or resize under it (the window, or Mini's
  // tab column shown or hidden, scrolling, the page's own layout changing); placed once, it was left behind
  // floating over the form.
  unlockDiv.style.position = 'absolute'
  function place () {
    if (!input.isConnected || !unlockDiv.isConnected) {
      return
    }
    const r = input.getBoundingClientRect()
    unlockDiv.style.left = (window.scrollX + (r.left + r.width - 20 - 10)) + 'px'
    unlockDiv.style.top = (window.scrollY + (r.top + (r.height - 20) / 2.0)) + 'px'
  }
  unlockDiv.style.left = (window.scrollX + (inputRect.left + inputRect.width - 20 - 10)) + 'px'
  unlockDiv.style.top = (window.scrollY + (inputRect.top + (inputRect.height - 20) / 2.0)) + 'px'
  let frame = null
  const follow = function () {
    if (frame) return
    frame = requestAnimationFrame(function () {
      frame = null
      place()
    })
  }
  window.addEventListener('resize', follow)
  window.addEventListener('scroll', follow, true)
  const watcher = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(follow) : null
  if (watcher) {
    watcher.observe(input)
    watcher.observe(document.documentElement)
  }
  // gone: it stops following
  unlockDiv._stopFollowing = function () {
    window.removeEventListener('resize', follow)
    window.removeEventListener('scroll', follow, true)
    if (watcher) watcher.disconnect()
  }

  // Button.
  var button = document.createElement('div')

  // Button style.
  button.style.width = '20px'
  button.style.height = '20px'
  button.style.opacity = 0.7
  button.style.color = window.getComputedStyle(input).color
  button.style.transition = '0.1s color'
  button.innerHTML = keyIcon

  // Button hover.
  button.addEventListener('mouseenter', (event) => {
    if (!event.isTrusted) return
    button.style.opacity = 1.0
  })
  button.addEventListener('mouseleave', (event) => {
    if (!event.isTrusted) return
    button.style.opacity = 0.7
  })

  // Click event.
  button.addEventListener('mousedown', (event) => {
    if (!event.isTrusted) return
    event.preventDefault()
    requestAutofill()
  })

  unlockDiv.appendChild(button)

  return unlockDiv
}

// Tries to find if an element has a specific attribute value that contains at
// least one of the values from 'matches' array.
function checkAttributes (element, attributes, matches) {
  for (const attribute of attributes) {
    const value = element.getAttribute(attribute)
    if (value == null) { continue }
    if (matches.some(match => value.toLowerCase().includes(match))) {
      return true
    }
  }
  return false
}

// Gets all input fields on a page that contain at least one of the provided
// strings in their name attribute.
function getBestInput (names, exclusionNames, types) {
  const allFields = [
    ...(document.querySelectorAll('form input') || []),
    ...(document.querySelectorAll('input') || [])
  ]
  // this list includes duplicates, but we only use the first one we find that matches, so there's no need to dedupe

  for (const field of allFields) {
    // checkAttribute won't work here because type can be a property but not an attribute
    if (!types.includes(field.type)) {
      continue
    }

    // We expect the field to have either 'name', 'formcontrolname' or 'id' attribute
    // that we can use to identify it as a login form input field.
    if (names.length === 0 || checkAttributes(field, ['name', 'formcontrolname', 'id', 'placholder', 'aria-label'], names)) {
      if (!checkAttributes(field, ['name', 'formcontrolname', 'id', 'placeholder', 'aria-label'], exclusionNames) && field.type !== 'hidden') {
        return field
      }
    }
  }
  return null
}

// Shortcut to get username fields from a page.
function getBestUsernameField () {
  return getBestInput(['user', 'name', 'mail', 'login', 'auth', 'identifier', 'account', 'acct'], ['confirm', 'filename'], ['text', 'email'])
}

// Shortcut to get password fields from a page.
function getBestPasswordField () {
  return getBestInput([], [], ['password'])
}

// Get a "confirm password" field, that is different from the given password input
function getPasswordConfirmationField (primaryField) {
  const autocompleteMarkedFields = Array.from(document.querySelectorAll('[autocomplete="new-password"]'))
  // If there is at lest one marked field in the docuemnt, assume the confirm password field is marked too
  if (autocompleteMarkedFields.length > 0) {
    return autocompleteMarkedFields.find(field => field !== primaryField)
  } else {
    const bestConfirmInput = getBestInput(['confirm', 'retype'], [], ['password'])
    if (bestConfirmInput && bestConfirmInput !== primaryField) {
      return bestConfirmInput
    }
  }
  return null
}

// Removes credentials list overlay.
function removeAutocompleteList () {
  if (currentAutocompleteList && currentAutocompleteList.parentNode) {
    currentAutocompleteList.parentNode.removeChild(currentAutocompleteList)
  }
}

// Populates username/password fields with provided credentials.
function fillCredentials (credentials) {
  const { username, password } = credentials
  const inputEvents = ['keydown', 'keypress', 'keyup', 'input', 'change']

  const usernameField = getBestUsernameField()
  if (usernameField) {
    usernameField.value = username
    for (const event of inputEvents) {
      usernameField.dispatchEvent(new Event(event, { bubbles: true }))
    }
  }

  const passwordField = getBestPasswordField()
  if (passwordField) {
    passwordField.value = password
    for (const event of inputEvents) {
      passwordField.dispatchEvent(new Event(event, { bubbles: true }))
    }
  }
}

// Setup a focus/click listener on the username input fields.
//
// When those events happen, we add a small overlay with a list of matching
// credentials. Clicking on an item in a list populates the input fields with
// selected username/password pair.
//
// - element: input field to add a listener to
// - credentials: an array of { username, password } objects
function addFocusListener (element, credentials) {
  // Creates an options list container, under the field, in the page's own coordinates.
  function buildContainer () {
    const inputRect = element.getBoundingClientRect()
    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const suggestionsDiv = document.createElement('div')
    suggestionsDiv.id = 'password-autocomplete-list'
    suggestionsDiv.style.cssText = [
      'position: absolute',
      'z-index: 2147483647',
      'box-sizing: border-box',
      'min-width: ' + Math.max(220, Math.round(inputRect.width)) + 'px',
      'max-width: 360px',
      'padding: 4px',
      'border-radius: 12px',
      'corner-shape: superellipse(1.4)',
      'background: ' + (dark ? '#262626' : '#ffffff'),
      'color: ' + (dark ? '#ededed' : '#171717'),
      'box-shadow: 0 0 0 0.5px ' + (dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)') + ', 0 12px 32px rgba(0,0,0,' + (dark ? '0.5' : '0.14') + '), 0 2px 6px rgba(0,0,0,0.06)',
      'font: 13px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      'text-align: left',
      'opacity: 0',
      'transform: translateY(-4px)',
      'transition: opacity 0.14s, transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1)'
    ].join(';')
    suggestionsDiv.style.top = (window.scrollY + inputRect.bottom + 6) + 'px'
    suggestionsDiv.style.left = (window.scrollX + inputRect.left) + 'px'
    suggestionsDiv._dark = dark
    requestAnimationFrame(function () {
      suggestionsDiv.style.opacity = '1'
      suggestionsDiv.style.transform = 'none'
    })
    return suggestionsDiv
  }

  // Adds an option row to the list container: a key, the username, and the site it was saved on.
  function addOption (parent, cred) {
    const dark = parent._dark
    const suggestionItem = document.createElement('div')
    suggestionItem.style.cssText = 'display: flex; align-items: center; gap: 9px; padding: 7px 9px; border-radius: 8px; cursor: default; transition: background-color 0.12s;'
    const icon = document.createElement('span')
    icon.style.cssText = 'flex: none; width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center; border-radius: 6px; background: ' + (dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.055)') + '; color: ' + (dark ? '#bdbdbd' : '#555')
    icon.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 14.5C18.81 14.5 21.5 11.81 21.5 8.5C21.5 5.19 18.81 2.5 15.5 2.5C12.19 2.5 9.5 5.19 9.5 8.5C9.5 9.38 9.69 10.22 10.03 10.97L2.5 18.5V21.5H5.5V19.5H7.5V17.5H9.5L13.03 13.97C13.78 14.31 14.62 14.5 15.5 14.5Z"/><path d="M17.5 6.5L16.5 7.5"/></svg>'
    const text = document.createElement('span')
    text.style.cssText = 'display: flex; flex-direction: column; min-width: 0;'
    const name = document.createElement('span')
    name.textContent = cred.username || '—'
    name.style.cssText = 'white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 500;'
    const where = document.createElement('span')
    where.textContent = (cred.domain && cred.domain !== window.location.hostname.replace(/^www\./, '') ? cred.domain + ' · ' : '') + '••••••••'
    where.style.cssText = 'white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 11.5px; color: ' + (dark ? '#949494' : '#737373')
    text.append(name, where)
    suggestionItem.append(icon, text)

    // Hover.
    suggestionItem.addEventListener('mouseenter', (event) => {
      if (!event.isTrusted) return
      suggestionItem.style.backgroundColor = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)'
    })
    suggestionItem.addEventListener('mouseleave', (event) => {
      if (!event.isTrusted) return
      suggestionItem.style.backgroundColor = 'transparent'
    })

    // When user picks the suggestion, we populate the form inputs with selected credentials. On mousedown,
    // so the field doesn't lose focus (and the list close) first.
    suggestionItem.addEventListener('mousedown', function (e) {
      if (!e.isTrusted) return
      e.preventDefault()
      removeAutocompleteList()
      // Mini's own logins come without their passwords: asked for now it's chosen ('password-autofill-fill-result')
      if (cred.password === undefined) {
        ipc.send('password-autofill-fill', { domain: cred.domain, username: cred.username })
        return
      }
      fillCredentials(cred)
      const passwordField = getBestPasswordField()
      if (passwordField) {
        passwordField.focus()
      }
    })

    parent.appendChild(suggestionItem)
  }

  // Creates autocomplete list and adds it below the activated field.
  function showAutocompleteList (e) {
    if (e && !e.isTrusted) return
    // already filled in by hand: nothing to offer
    if (element.value && getBestPasswordField() && getBestPasswordField().value) return
    removeAutocompleteList()
    const container = buildContainer()
    for (const cred of credentials) {
      addOption(container, cred)
    }
    document.body.appendChild(container)
    currentAutocompleteList = container
  }

  if (element._airSavedLogins) {
    // already offering: just the latest logins
    element._airSavedLogins.credentials = credentials
  } else {
    element._airSavedLogins = { credentials }
    element.addEventListener('focus', function (e) { credentials = element._airSavedLogins.credentials; showAutocompleteList(e) })
    element.addEventListener('click', function (e) { credentials = element._airSavedLogins.credentials; showAutocompleteList(e) })
    // typing: the list steps aside
    element.addEventListener('input', function (e) { if (e.isTrusted) removeAutocompleteList() })
    element.addEventListener('blur', function () { setTimeout(removeAutocompleteList, 120) })
    element.addEventListener('keydown', function (e) { if (e.key === 'Escape') removeAutocompleteList() })
    // the page resized (the window, Mini's tab column): the list under the field goes, rather than staying
    // where the field was
    window.addEventListener('resize', removeAutocompleteList)
  }

  // Show the autocomplete list right away if field is already focused.
  // Userful for login pages which auto-focus the input field on page load.
  if (element === document.activeElement) {
    showAutocompleteList()
  }
}

function requestAutofill () {
  if (getBestUsernameField() && getBestPasswordField()) {
    ipc.send('password-autofill')
  }
}

/*
Looking up a page's saved logins by itself, once it has a login form: when autofill is enabled, and
again whenever the page adds fields (sites that build their forms with script, or show a sign-in
dialog), at most every half second, and only for a form not already looked up for.
*/
var lookedUpFor = null
function lookUpSavedLogins () {
  const username = getBestUsernameField()
  const password = getBestPasswordField()
  if (!username || !password || lookedUpFor === password) {
    return
  }
  lookedUpFor = password
  ipc.send('password-autofill', { automatic: true })
}
var lookupTimer = null
function watchForLoginForms () {
  lookUpSavedLogins()
  new MutationObserver(function (changes) {
    if (lookupTimer) return
    const addedFields = changes.some(c => Array.from(c.addedNodes).some(n => n.nodeType === 1 && (n.tagName === 'INPUT' || (n.querySelector && n.querySelector('input')))))
    if (!addedFields) return
    lookupTimer = setTimeout(function () {
      lookupTimer = null
      lookUpSavedLogins()
    }, 500)
  }).observe(document.documentElement, { childList: true, subtree: true })
}

function maybeAddUnlockButton (target) {
  // require both a username and a password field to reduce the false-positive rate
  if (target instanceof Node && getBestUsernameField() && getBestPasswordField()) {
    if (getBestUsernameField().isSameNode(target) || getBestPasswordField().isSameNode(target)) {
      const unlockButton = createUnlockButton(target)
      document.body.appendChild(unlockButton)

      currentUnlockButton = unlockButton
    }
  }
}

function checkInitialFocus () {
  maybeAddUnlockButton(document.activeElement)
}

function handleFocus (event) {
  if (!event.isTrusted) return
  maybeAddUnlockButton(event.target)
}

function handleBlur (event) {
  if (!event.isTrusted) return
  if (currentUnlockButton !== null && currentUnlockButton.parentElement != null) {
    if (currentUnlockButton._stopFollowing) currentUnlockButton._stopFollowing()
    currentUnlockButton.parentElement.removeChild(currentUnlockButton)
    currentUnlockButton = null
  }
}

// Handle credentials fetched from the backend. Credentials are expected to be
// an array of { username, password, manager } objects.
ipc.on('password-autofill-match', (event, data) => {
  if (data.hostname !== window.location.hostname) {
    throw new Error('password origin must match current page origin')
  }

  // found by the page itself: offered under the fields, filled only when one is chosen
  if (data.automatic) {
    if (data.credentials.length > 0) {
      const username = getBestUsernameField()
      const password = getBestPasswordField()
      if (username) addFocusListener(username, data.credentials)
      if (password) addFocusListener(password, data.credentials)
    }
    return
  }

  if (data.credentials.length === 0) {
    if (currentUnlockButton && currentUnlockButton.children.length > 0) {
      currentUnlockButton.children[0].style.color = 'rgb(180, 0, 0)'
    }
  } else if (data.credentials.length === 1) {
    fillCredentials(data.credentials[0])
    const firstPasswordField = getBestPasswordField()
    if (firstPasswordField) {
      firstPasswordField.focus()
    }
  } else {
    const firstField = getBestUsernameField()
    if (firstField) {
      addFocusListener(firstField, data.credentials)
      firstField.focus()
    }
  }
})

// the password for a login chosen from the list
ipc.on('password-autofill-fill-result', (event, data) => {
  if (!data || data.hostname !== window.location.hostname) {
    return
  }
  fillCredentials({ username: data.username, password: data.password })
  const passwordField = getBestPasswordField()
  if (passwordField) {
    passwordField.focus()
  }
})

// Trigger autofill check from keyboard shortcut.
ipc.on('password-autofill-shortcut', (event) => {
  requestAutofill()
})

// Autofill enabled event handler. Initializes focus listeners for input fields.
ipc.on('password-autofill-enabled', (event) => {
  checkInitialFocus()
  watchForLoginForms()

  // Add default focus event listeners.
  window.addEventListener('blur', handleBlur, true)
  window.addEventListener('focus', handleFocus, true)
})

// Check if password autofill is configured.
window.addEventListener('load', function (event) {
  if (!event.isTrusted) return
  ipc.send('password-autofill-check')
})

// send passwords back to the main process so they can be saved to storage
function handleFormSubmit (event) {
  if (event && !event.isTrusted) return
  var usernameValue = getBestUsernameField()?.value
  var passwordValue = getBestPasswordField()?.value

  if ((usernameValue && usernameValue.length > 0) && (passwordValue && passwordValue.length > 0)) {
    ipc.send('password-form-filled', [window.location.toString(), usernameValue, passwordValue])
  }
}

window.addEventListener('submit', handleFormSubmit)

// watch for clicks on button[type=submit]
window.addEventListener('click', function (e) {
  if (!e.isTrusted) return
  const path = (e.path) || (e.composed && e.composedPath())
  if (!path) {
    return
  }
  path.forEach(function (el) {
    if (el.tagName === 'BUTTON' && el.getAttribute('type') === 'submit' && !el.disabled) {
      handleFormSubmit()
    }
  })
}, true)

electron.webFrame.executeJavaScript(`
var origSubmit = HTMLFormElement.prototype.submit;
HTMLFormElement.prototype.submit = function () {
  window.postMessage({message: 'formSubmit'})
  origSubmit.apply(this, arguments)
}
`)

window.addEventListener('message', function (e) {
  if (!e.isTrusted) return
  if (e.data && e.data.message && e.data.message === 'formSubmit') {
    handleFormSubmit()
  }
})

const passwordGenerationCharset = 'bcdfghjklmnpqrstvwxyzBCDFGHJKLMNPQRSTVWXYZ0123456789-_!'

function fillWithInputEvent (input, value) {
  input.value = value
  const simulatedEvent = new InputEvent('input', {
    inputType: 'insertReplacementText',
    data: value
  })
  input.dispatchEvent(simulatedEvent)
}

/*
Multiple generation requests use the same password for a 5-minute period so that it's easier to fill "confirm password" fields
Since this script is part of the preload, it will only persist for a single page navigation
*/
let priorGeneratedPassword = ''

ipc.on('generate-password', function (e, location) {
  var input = (document.activeElement.matches('input[type=password]')) ? document.activeElement : Array.from(document.elementsFromPoint(location.x, location.y)).find(el => el.matches('input[type=password]'))

  if (input) {
    let generatedPassword = ''

    if (priorGeneratedPassword) {
      generatedPassword = priorGeneratedPassword
    } else {
      // Math.random would probably suffice also, as the page is about to have access to the password anyway once we insert it into the field.
      const values = new Uint8Array(16)
      crypto.getRandomValues(values)

      values.forEach(function (value) {
        generatedPassword += passwordGenerationCharset[Math.floor((value / 256) * passwordGenerationCharset.length)]
      })

      priorGeneratedPassword = generatedPassword
      setTimeout(() => {
        priorGeneratedPassword = ''
      }, 5 * 60 * 1000)
    }

    fillWithInputEvent(input, generatedPassword)

    var confirmationInput = getPasswordConfirmationField(input)

    if (confirmationInput) {
      fillWithInputEvent(confirmationInput, generatedPassword)
    }

    setTimeout(function () {
      if (input.value === generatedPassword) {
        var usernameValue = getBestUsernameField()?.value
        ipc.send('password-form-filled', [window.location.toString(), usernameValue, generatedPassword])
      }
    }, 0)
  }
})
