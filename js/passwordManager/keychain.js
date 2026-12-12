const { ipcRenderer } = require('electron')
const papaparse = require('papaparse')
const passwordUrlUtils = require('./passwordUrlUtils.js')

class Keychain {
  constructor () {
    this.name = 'Built-in password manager'
  }

  getDownloadLink () {
    return null
  }

  getLocalPath () {
    return null
  }

  getSetupMode () {
    return null
  }

  async checkIfConfigured () {
    return true
  }

  isUnlocked () {
    return true
  }

  // the logins saved for this host first, then those saved elsewhere on the same site
  matching (list, domain) {
    const site = passwordUrlUtils.siteOf(domain)
    return list
      .filter(result => result.domain === domain || passwordUrlUtils.siteOf(result.domain) === site)
      .sort((a, b) => (b.domain === domain) - (a.domain === domain))
      .map(result => ({ ...result, manager: 'Keychain' }))
  }

  /*
  A site's logins without their passwords (main/keychainService.js keeps which there are beside the file),
  so offering them reads nothing from the keychain: each password is read only once its login is chosen
  (getPassword). null while that isn't known without reading the file (before it's first listed).
  */
  async getLogins (domain) {
    const list = await ipcRenderer.invoke('credentialStoreGetLogins')
    return list ? this.matching(list, domain) : null
  }

  getPassword (domain, username) {
    return ipcRenderer.invoke('credentialStoreGetPassword', { domain, username })
  }

  hasLogin (domain, username, password) {
    return ipcRenderer.invoke('credentialStoreHasLogin', { domain, username, password })
  }

  // Touch ID (where the Mac has it) before a password is filled; a minute's grace per site
  prove (site, reason) {
    return ipcRenderer.invoke('credentialStoreProve', { site, reason })
  }

  // Touch ID or the Mac's password, every time, before a password is shown or all are exported
  proveNow (reason) {
    return ipcRenderer.invoke('credentialStoreProve', { always: true, reason })
  }

  // every login for the site, with passwords: reads the file
  async getSuggestions (domain) {
    return this.matching(await ipcRenderer.invoke('credentialStoreGetCredentials'), domain)
  }

  saveCredential (domain, username, password) {
    return ipcRenderer.invoke('credentialStoreSetPassword', { domain, username, password })
  }

  deleteCredential (domain, username) {
    return ipcRenderer.invoke('credentialStoreDeletePassword', { domain, username })
  }

  async importCredentials (fileContents) {
    try {
      const csvData = papaparse.parse(fileContents, {
        header: true,
        skipEmptyLines: true,
        transformHeader (header) {
          return header.toLowerCase().trim().replace(/["']/g, '')
        }
      })
      const credentialsToImport = csvData.data.map((credential) => {
        try {
          const includesProtocol = credential.url.match(/^https?:\/\//g)
          const domainWithProtocol = includesProtocol ? credential.url : `https://${credential.url}`

          return {
            domain: new URL(domainWithProtocol).hostname.replace(/^www\./g, ''),
            username: credential.username,
            password: credential.password
          }
        } catch {
          return null
        }
      }).filter(credential => credential !== null)

      if (credentialsToImport.length === 0) return []

      const currentCredentials = await this.getAllCredentials()
      const credentialsWithoutDuplicates = currentCredentials.filter(account => !credentialsToImport.some(a => a.domain === account.domain && a.username === account.username))

      const mergedCredentials = credentialsWithoutDuplicates.concat(credentialsToImport)

      await ipcRenderer.invoke('credentialStoreSetPasswordBulk', mergedCredentials)
      return mergedCredentials
    } catch (error) {
      console.error('Error importing credentials:', error)
      return []
    }
  }

  getAllCredentials () {
    return ipcRenderer.invoke('credentialStoreGetCredentials').then(function (results) {
      return results.map(function (result) {
        return {
          ...result,
          manager: 'Keychain'
        }
      })
    })
  }
}

module.exports = Keychain
