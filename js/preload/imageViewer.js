/*
An image shown on its own (View Image, or Open Image in New Tab: Chromium's page for an image file): a round close
button at its top right, and Escape, as an image viewer has them. Back to the page it came from; opened in a tab of
its own, with nothing to go back to, the tab closes.

Only for a page that is the image itself (its document is an image type). The button is in a closed shadow root,
styled with a constructed stylesheet, which a site's Content-Security-Policy on the image doesn't block.
*/

(function () {
  if (!process.isMainFrame || !/^image\//i.test(document.contentType || '')) {
    return
  }

  function close () {
    if (window.history.length > 1) {
      window.history.back()
    } else {
      ipc.send('close-window')
    }
  }

  function add () {
    if (!document.body || document.getElementById('mini-image-close')) return
    const host = document.createElement('div')
    host.id = 'mini-image-close'
    const root = host.attachShadow({ mode: 'closed' })
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(`
      button {
        position: fixed;
        top: 14px;
        right: 14px;
        z-index: 2147483647;
        width: 32px;
        height: 32px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: rgba(40, 40, 40, 0.62);
        color: #ededed;
        box-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.18), 0 4px 14px rgba(0, 0, 0, 0.3);
        -webkit-backdrop-filter: blur(14px) saturate(1.4);
        backdrop-filter: blur(14px) saturate(1.4);
        cursor: default;
        transition: background-color 0.15s ease, transform 0.15s ease;
      }
      button:hover { background: rgba(60, 60, 60, 0.78); }
      button:active { transform: scale(0.94); }
      button:focus-visible { outline: 2px solid rgba(255, 255, 255, 0.6); outline-offset: 2px; }
      svg { width: 14px; height: 14px; }
    `)
    root.adoptedStyleSheets = [sheet]
    const button = document.createElement('button')
    button.type = 'button'
    button.title = 'Close'
    button.setAttribute('aria-label', 'Close')
    button.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>'
    button.addEventListener('click', close)
    root.appendChild(button)
    document.body.appendChild(host)
  }

  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && !document.fullscreenElement) {
      close()
    }
  })

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', add, { once: true })
  } else {
    add()
  }
})()
