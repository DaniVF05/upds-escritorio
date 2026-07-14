const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 820,
    minHeight: 560,
    backgroundColor: '#0e1420',
    autoHideMenuBar: true,
    webPreferences: {
      // preload.js es el único puente permitido entre el proceso renderer
      // (la página HTML/CSS/JS, sin acceso a Node) y el proceso principal
      // (con acceso a Node/OS). No usamos build ni framework de UI: el
      // mismo index.html que funciona en un navegador se carga tal cual
      // dentro de la ventana nativa.
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, // aísla el contexto de la página del contexto de Node -> seguridad
      nodeIntegration: false  // el renderer NO tiene acceso directo a Node por seguridad
    }
  });

  // Carga el archivo local de la app -> misma página que se abre en un navegador,
  // solo que ahora corre dentro de una ventana de escritorio nativa.
  win.loadFile(path.join(__dirname, '..', 'app', 'index.html'));
}

app.whenReady().then(() => {
  createWindow();

  // En macOS es común volver a crear una ventana al hacer clic en el dock
  // si no hay ninguna ventana abierta.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

// En Windows/Linux la app se cierra por completo al cerrar todas las ventanas.
// En macOS se mantiene activa en el dock (comportamiento estándar).
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
