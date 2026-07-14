const { contextBridge } = require('electron');
const os = require('os');

// contextBridge expone de forma controlada y segura un pequeño API
// (window.sistema) hacia la página (index.html/script.js), sin darle acceso
// completo a Node.js. Es la práctica recomendada por la documentación
// oficial de Electron para evitar vulnerabilidades de seguridad.
contextBridge.exposeInMainWorld('sistema', {
  plataforma: process.platform,           // win32 | linux | darwin
  versiones: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron
  },
  usuario: os.userInfo().username
});
