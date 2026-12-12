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

/*
Which local PDFs may be read: only ones Mini itself opened in the viewer. Chromium sends no referrer with these
requests, and a site can still make a blind (no-cors) one, so each file:// address is signed with a key kept in
the profile (localPDFKey) as the viewer's address is made (js/pdfViewer.js), and only an address with its
signature is served. A site can't make one; a PDF tab restored after a restart still has its own.
*/
const pdfCrypto = require('crypto') // (crypto is main/extensions.js's, in the same built file)
let pdfKey = null
function localPDFKey () {
  if (pdfKey) return pdfKey
  const keyPath = path.join(app.getPath('userData'), 'localPDFKey')
  try {
    pdfKey = fs.readFileSync(keyPath, 'utf8').trim()
  } catch (e) {}
  if (!pdfKey || pdfKey.length < 64) {
    pdfKey = pdfCrypto.randomBytes(32).toString('hex')
    try {
      fs.writeFileSync(keyPath, pdfKey, { mode: 0o600 })
    } catch (e) {}
  }
  return pdfKey
}
function localPDFSeal (fileURL) {
  return pdfCrypto.createHmac('sha256', localPDFKey()).update(fileURL).digest('hex')
}
ipc.on('localPDFSeal', function (e, fileURL) {
  e.returnValue = typeof fileURL === 'string' && /^file:/i.test(fileURL) ? localPDFSeal(fileURL) : null
})

async function localPDF (req) {
  const refused = new Response('not allowed', { status: 403, headers: { 'content-type': 'text/plain' } })
  const params = new URL(req.url).searchParams
  const asked = params.get('url') || ''
  const seal = Buffer.from(String(params.get('seal') || ''))
  const expected = Buffer.from(localPDFSeal(asked))
  if (seal.length !== expected.length || !pdfCrypto.timingSafeEqual(seal, expected)) return refused
  let file
  try {
    file = new URL(asked)
  } catch (e) {
    return refused
  }
  if (file.protocol !== 'file:' || !/\.pdf$/i.test(decodeURIComponent(file.pathname))) return refused
  const response = await net.fetch(file.toString()).catch(() => null)
  if (!response || !response.ok) return new Response('not found', { status: 404, headers: { 'content-type': 'text/plain' } })
  return new Response(response.body, {
    status: 200,
    headers: { 'content-type': 'application/pdf', 'content-security-policy': defaultCSP }
  })
}

function registerBundleProtocol (ses) {
  ses.protocol.handle('min', function (req) {
    return Response.redirect('mini' + req.url.substring('min'.length), 301)
  })

  ses.protocol.handle('mini', async (req) => {
    let { host, pathname } = new URL(req.url)

    if (pathname.charAt(0) === '/') {
      pathname = pathname.substring(1)
    }

    /*
    A PDF on this computer, for the PDF viewer (pages/pdfViewer): its page is a mini:// one, which may not read
    file:// addresses itself, so it asks here, at its own origin: mini://app/local-pdf?url=file:///.../a.pdf. Only
    a .pdf file, and only for the viewer: what's asked for comes back to it alone (a site can't read a mini://
    response).
    */
    if (host === 'app' && pathname === 'local-pdf') {
      return localPDF(req)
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
