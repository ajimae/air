var regedit = require('regedit')

var installPath = process.execPath

var keysToCreate = [
  'HKCU\\Software\\Classes\\Mini',
  'HKCU\\Software\\Classes\\Mini\\Application',
  'HKCU\\Software\\Classes\\Mini\\DefaulIcon',
  'HKCU\\Software\\Classes\\Mini\\shell\\open\\command',
  'HKCU\\Software\\Clients\\StartMenuInternet\\Mini\\Capabilities\\FileAssociations',
  'HKCU\\Software\\Clients\\StartMenuInternet\\Mini\\Capabilities\\StartMenu',
  'HKCU\\Software\\Clients\\StartMenuInternet\\Mini\\Capabilities\\URLAssociations',
  'HKCU\\Software\\Clients\\StartMenuInternet\\Mini\\DefaultIcon',
  'HKCU\\Software\\Clients\\StartMenuInternet\\Mini\\InstallInfo',
  'HKCU\\Software\\Clients\\StartMenuInternet\\Mini\\shell\\open\\command'
]

var registryConfig = {
  'HKCU\\Software\\RegisteredApplications': {
    Mini: {
      value: 'Software\\Clients\\StartMenuInternet\\Mini\\Capabilities',
      type: 'REG_SZ'
    }
  },
  'HKCU\\Software\\Classes\\Mini': {
    default: {
      value: 'Mini Browser Document',
      type: 'REG_DEFAULT'
    }
  },
  'HKCU\\Software\\Classes\\Mini\\Application': {
    ApplicationIcon: {
      value: installPath + ',0',
      type: 'REG_SZ'
    },
    ApplicationName: {
      value: 'Mini',
      type: 'REG_SZ'
    },
    AppUserModelId: {
      value: 'Mini',
      type: 'REG_SZ'
    }
  },
  'HKCU\\Software\\Classes\\Mini\\DefaulIcon': {
    ApplicationIcon: {
      value: installPath + ',0',
      type: 'REG_SZ'
    }
  },
  'HKCU\\Software\\Classes\\Mini\\shell\\open\\command': {
    default: {
      value: '"' + installPath + '" "%1"',
      type: 'REG_DEFAULT'
    }
  },
  'HKCU\\Software\\Classes\\.htm\\OpenWithProgIds': {
    Mini: {
      value: 'Empty',
      type: 'REG_SZ'
    }
  },
  'HKCU\\Software\\Classes\\.html\\OpenWithProgIds': {
    Mini: {
      value: 'Empty',
      type: 'REG_SZ'
    }
  },
  'HKCU\\Software\\Clients\\StartMenuInternet\\Mini\\Capabilities\\FileAssociations': {
    '.htm': {
      value: 'Mini',
      type: 'REG_SZ'
    },
    '.html': {
      value: 'Mini',
      type: 'REG_SZ'
    }
  },
  'HKCU\\Software\\Clients\\StartMenuInternet\\Mini\\Capabilities\\StartMenu': {
    StartMenuInternet: {
      value: 'Mini',
      type: 'REG_SZ'
    }
  },
  'HKCU\\Software\\Clients\\StartMenuInternet\\Mini\\Capabilities\\URLAssociations': {
    http: {
      value: 'Mini',
      type: 'REG_SZ'
    },
    https: {
      value: 'Mini',
      type: 'REG_SZ'
    }
  },
  'HKCU\\Software\\Clients\\StartMenuInternet\\Mini\\DefaultIcon': {
    default: {
      value: installPath + ',0',
      type: 'REG_DEFAULT'
    }
  },
  'HKCU\\Software\\Clients\\StartMenuInternet\\Mini\\InstallInfo': {
    IconsVisible: {
      value: 1,
      type: 'REG_DWORD'
    }
  },
  'HKCU\\Software\\Clients\\StartMenuInternet\\Mini\\shell\\open\\command': {
    default: {
      value: installPath,
      type: 'REG_DEFAULT'
    }
  }
}

var registryInstaller = {
  install: function () {
    return new Promise(function (resolve, reject) {
      regedit.createKey(keysToCreate, function (err) {
        regedit.putValue(registryConfig, function (err) {
          if (err) {
            reject()
          } else {
            resolve()
          }
        })
      })
    })
  },
  uninstall: function () {
    return new Promise(function (resolve, reject) {
      regedit.deleteKey(keysToCreate, function (err) {
        if (err) {
          reject()
        } else {
          resolve()
        }
      })
    })
  }
}
