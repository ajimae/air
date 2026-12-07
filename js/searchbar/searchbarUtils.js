var urlParser = require('util/urlParser.js')
var icons = require('util/icons.js')
var faviconCache = require('util/faviconCache.js')

var lastItemDeletion = Date.now() // TODO get rid of this

function extractTokens (text, tokens) {
  var remainingText = text
  var out = []

  var nextToken

  while (nextToken?.index !== -1) {
    nextToken = tokens.map(token => ({ token, index: remainingText.toLowerCase().indexOf(token) }))
      .reduce((a, b) => {
        if ((a.index <= b.index && a.index !== -1) || (b.index === -1)) {
          return a
        } else {
          return b
        }
      })

    if (nextToken.index !== -1) {
      out.push(remainingText.substring(0, nextToken.index))
      out.push({ token: remainingText.substring(nextToken.index, nextToken.index + nextToken.token.length) })
      remainingText = remainingText.substring(nextToken.index + nextToken.token.length)
    }
  }
  out.push(remainingText)

  return out
}

// creates a result item

/*
data:

title: string - the title of the item
metadata: array - a list of strings to include (separated by hyphens) in front of the secondary text
secondaryText: string - the item's secondary text
icon: string - the name of a carbon icon.
iconImage: string - the URL of an image to show as an icon
descriptionBlock: string - the text in the description block,
delete: function - a function to call to delete the result item when a left swipe is detected
showDeleteButton - whether to show an [x] button that calls the delete function
button: {icon: string, fn: function} a button that will appear to the right of the item (if showDeleteButton is false)
classList: array - a list of classes to add to the item
fakeFocus - boolean - whether the item should appear to be focused,
*/

function createItem (data) {
  var item = document.createElement('div')
  item.classList.add('searchbar-item')

  item.setAttribute('tabindex', '-1')

  if (data.classList) {
    for (var i = 0; i < data.classList.length; i++) {
      item.classList.add(data.classList[i])
    }
  }

  if (data.fakeFocus) {
    item.classList.add('fakefocus')
  }

  // a page's row: its site's own icon when one has been seen (js/util/faviconCache.js), the globe otherwise
  var pageURL = data.pageURL || data.url
  if (!data.iconImage && pageURL && (!data.icon || data.icon === 'carbon:earth' || data.icon === 'carbon:wikis')) {
    var favicon = faviconCache.get(pageURL)
    if (favicon) {
      data.iconImage = favicon
      data.icon = null
    }
  }
  if (!data.icon && !data.iconImage && pageURL) {
    data.icon = 'carbon:earth'
  }

  if (data.iconHTML) {
    // markup for the tile given whole: a task's own icon (js/searchbar/customBangs.js)
    var markEl = document.createElement('span')
    markEl.className = 'item-icon ' + (data.iconClass || '')
    markEl.innerHTML = data.iconHTML
    item.appendChild(markEl)
  } else if (data.icon) {
    // Mini's fine icons, on a tile (css/listItem.css); the icon font for any it doesn't have yet
    var fine = icons.forCarbon(data.icon)
    var el
    if (fine) {
      el = document.createElement('span')
      el.className = 'item-icon'
      el.innerHTML = fine
    } else {
      el = document.createElement('i')
      el.className = 'i ' + data.icon
    }
    item.appendChild(el)
  }

  if (data.title) {
    var title = document.createElement('span')
    title.classList.add('title')

    if (!data.secondaryText) {
      title.classList.add('wide')
    }

    title.textContent = data.title.substring(0, 1000)

    item.appendChild(title)
  }

  if (data.secondaryText) {
    var secondaryText = document.createElement('span')
    secondaryText.classList.add('secondary-text')

    secondaryText.textContent = data.secondaryText.substring(0, 1000)

    item.appendChild(secondaryText)

    if (data.metadata) {
      data.metadata.forEach(function (str) {
        var metadataElement = document.createElement('span')
        metadataElement.className = 'md-info'

        metadataElement.textContent = str

        secondaryText.insertBefore(metadataElement, secondaryText.firstChild)
      })
    }
  }

  if (data.iconImage) {
    var iconImage = document.createElement('img')
    iconImage.className = 'icon-image'
    iconImage.src = data.iconImage
    iconImage.setAttribute('aria-hidden', true)
    // an icon that won't load: the globe in its place
    iconImage.addEventListener('error', function () {
      var globe = document.createElement('span')
      globe.className = 'item-icon'
      globe.innerHTML = icons.forCarbon('carbon:earth')
      iconImage.replaceWith(globe)
    }, { once: true })

    item.insertBefore(iconImage, item.childNodes[0])
  }

  if (data.descriptionBlock) {
    var dBlock = document.createElement('span')
    dBlock.classList.add('description-block')

    if (data.highlightedTerms) {
      extractTokens(data.descriptionBlock, data.highlightedTerms).forEach(function (span) {
        if (typeof span === 'string') {
          dBlock.appendChild(document.createTextNode(span))
        } else {
          var s = document.createElement('strong')
          s.textContent = span.token
          dBlock.appendChild(s)
        }
      })
    } else {
      dBlock.textContent = data.descriptionBlock
    }
    item.appendChild(dBlock)
  }

  if (data.delete) {
    item.addEventListener('mousewheel', function (e) {
      var self = this
      if (e.deltaX > 50 && e.deltaY < 3 && Date.now() - lastItemDeletion > 700) {
        lastItemDeletion = Date.now()

        self.style.opacity = '0'
        self.style.transform = 'translateX(-100%)'

        setTimeout(function () {
          data.delete(self)
          self.parentNode.removeChild(self)
          lastItemDeletion = Date.now()
        }, 200)
      }
    })

    item.addEventListener('auxclick', function (e) {
      if (e.which === 2) { // middle mouse click
        data.delete(item)
        item.parentNode.removeChild(item)
      }
    })
  }

  // delete button is just a pre-defined action button
  if (data.showDeleteButton) {
    data.button = {
      icon: 'carbon:close',
      fn: function () {
        data.delete(item)
        item.parentNode.removeChild(item)
      }
    }
  }

  if (data.button) {
    var button = document.createElement('button')
    button.classList.add('action-button')
    button.classList.add('ignores-keyboard-focus') // for keyboardNavigationHelper
    button.tabIndex = -1
    var fineButton = icons.forCarbon(data.button.icon)
    if (fineButton) {
      button.innerHTML = fineButton
    } else {
      button.classList.add('i')
      button.classList.add(data.button.icon)
    }

    button.addEventListener('click', function (e) {
      e.stopPropagation()
      data.button.fn(this)
    })
    item.appendChild(button)
    item.classList.add('has-action-button')
  }

  if (data.textActionButtons) {
    var buttonArea = document.createElement('div')
    buttonArea.className = 'text-action-button-row'

    data.textActionButtons.forEach(function (buttonEntry) {
      var button = document.createElement('button')
      button.className = 'action-button-horizontal'
      if (buttonEntry.default) {
        button.classList.add('ignores-keyboard-focus')
        button.classList.add('default-action')
      }
      button.tabIndex = -1
      if (buttonEntry.icon) {
        var fineIcon = icons.forCarbon(buttonEntry.icon)
        if (fineIcon) {
          button.insertAdjacentHTML('beforeend', fineIcon)
        } else {
          var el = document.createElement('i')
          el.className = 'i ' + buttonEntry.icon
          button.appendChild(el)
        }
      }

      button.appendChild(document.createTextNode(buttonEntry.text))

      if (buttonEntry.fn) {
        button.addEventListener('click', function (e) {
          e.stopPropagation()
          buttonEntry.fn.call(this, e)
        })
        button.addEventListener('keydown', function (e) {
          if (e.keyCode === 13) {
            button.click()
            e.stopPropagation()
          }
        })
      }
      buttonArea.appendChild(button)
    })

    item.appendChild(buttonArea)
  }

  if (data.click) {
    item.addEventListener('click', data.click)
    // kept, for a press whose row is drawn again before the button comes up (js/searchbar/searchbar.js)
    item._activate = data.click
  }

  item.addEventListener('keydown', function (e) {
    // return should act like click
    if (e.keyCode === 13) {
      item.click()
      e.stopPropagation()
    }
  })

  return item
}

function createHeading (data) {
  var heading = document.createElement('h4')
  heading.className = 'searchbar-heading'
  heading.textContent = data.text || ''
  return heading
}

// attempts to shorten a page title, removing unimportant text like the site name
function getRealTitle (text) {
  // don't try to parse URL's
  if (urlParser.isURL(text)) {
    return text
  }

  var possibleCharacters = ['|', ':', ' - ', ' — ']

  for (var i = 0; i < possibleCharacters.length; i++) {
    var char = possibleCharacters[i]
    // match url's of pattern: title | website name
    var titleChunks = text.split(char)

    if (titleChunks.length >= 2) {
      var titleChunksTrimmed = titleChunks.map(c => c.trim())
      if (titleChunksTrimmed[titleChunksTrimmed.length - 1].length < 5 || titleChunksTrimmed[titleChunksTrimmed.length - 1].length / text.length <= 0.3) {
        return titleChunks.slice(0, -1).join(char)
      }
    }
  }

  // fallback to the regular title

  return text
}

function createLazyList (scrollRoot) {
  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return
      observer.unobserve(entry.target)
      // the list may have been replaced since
      if (entry.target.parentNode) {
        const itemIndex = parseInt(entry.target.getAttribute('data-index'))
        entry.target.parentNode.replaceChild(createItem(dataEntries[itemIndex]), entry.target)
      }
    })
  }, {
    root: scrollRoot,
    threshold: 0,
    rootMargin: '750px'
  })

  let itemCount = 0
  const dataEntries = []

  return {
    createPlaceholder: function () {
      const el = document.createElement('div')
      el.className = 'searchbar-item placeholder'
      el.setAttribute('data-index', itemCount)
      itemCount++
      return el
    },
    lazyRenderItem: function (placeholder, data) {
      dataEntries.push(data)
      const itemIndex = parseInt(placeholder.getAttribute('data-index'))
      // the intersection observer renders items asynchronously, which causes flickering when the items first appear
      // to avoid this, the first 25 items (roughly ~1 screen) are rendered immediately
      if (itemIndex < 25) {
        placeholder.parentNode.replaceChild(createItem(dataEntries[itemIndex]), placeholder)
      } else {
        observer.observe(placeholder)
      }
    }
  }
}

module.exports = { createItem, createLazyList, createHeading, getRealTitle }
