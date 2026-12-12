const { pathToFileURL } = require('url')

// style-src: also the one fixed style block of the extensions' buttons (electron-chrome-extensions' <browser-action-list>)
const defaultCSP = "script-src 'self'; style-src 'self' 'sha256-EcmZWsVOOb/2FKPnrt1taNtRFqbR3tL7BMlKMu1vsmQ='; object-src 'none'; form-action 'self';"

// Translate Page (pages/translateService) runs its translator as WebAssembly, in a worker
// (node_modules/@browsermt), and the PDF viewer's worker decodes JPEG 2000 pictures (scanned PDFs have them)
// with it: those, and only those, may compile it
const wasmCSP = defaultCSP.replace("script-src 'self';", "script-src 'self' 'wasm-unsafe-eval';")
const wasmPaths = ['pages/translateService/', 'node_modules/@browsermt/bergamot-translator/', 'node_modules/pdfjs-dist/build/pdf.worker.mjs']

/*
Mini's own pages are at mini:// (mini://app/..., and in short mini://settings and the like). The legacy
min:// scheme they used before still works: any min:// address goes on to the same mini:// one, so tabs,
history and bookmarks saved with it keep opening.
*/
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'mini',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
    }
  },
  {
    scheme: 'min',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
    }
  }
])

function registerBundleProtocol (ses) {
  ses.protocol.handle('min', function (req) {
    return Response.redirect('mini' + req.url.substring('min'.length), 301)
  })

  ses.protocol.handle('mini', async (req) => {
    let { host, pathname } = new URL(req.url)

    if (pathname.charAt(0) === '/') {
      pathname = pathname.substring(1)
    }

    if (host !== 'app') {
      return new Response('bad', {
        status: 400,
        headers: { 'content-type': 'text/html' }
      })
    }

    // NB, this checks for paths that escape the bundle, e.g.
    // app://bundle/../../secret_file.txt
    const pathToServe = path.resolve(__dirname, pathname)
    const relativePath = path.relative(__dirname, pathToServe)
    const isSafe = relativePath && !relativePath.startsWith('..') && !path.isAbsolute(relativePath)

    if (!isSafe) {
      return new Response('bad', {
        status: 400,
        headers: { 'content-type': 'text/html' }
      })
    }

    const response = await net.fetch(pathToFileURL(pathToServe).toString())

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: {
        'content-type': response.headers.get('content-type'),
        'content-security-policy': wasmPaths.some(p => relativePath.split(path.sep).join('/').startsWith(p)) ? wasmCSP : defaultCSP
      }
    })
  })
}

app.on('session-created', (ses) => {
  if (ses !== session.defaultSession) {
    registerBundleProtocol(ses)
  }
})
