# UPDS Académico — Actividad 3
## Configurando el Entorno de Desarrollo: Mi Primer Proyecto con Electron (Node.js)

**Universidad Privada Domingo Savio** — Programación 4

Este proyecto es **una sola aplicación con dos formas de abrirla**:

1. **Como página web**: abriendo `app/index.html` directamente en cualquier
   navegador (celular, PC, sin instalar nada).
2. **Como app de escritorio**: la misma página, cargada dentro de una ventana
   nativa con **Electron**, que es la entrega que pide esta actividad.

No es "Hola Mundo" genérico — es un **gestor académico real** (promedio
ponderado, horario semanal y pendientes) que puedo seguir usando después de
entregar la actividad.

---

## 1. Nombre del programa elegido y justificación

Elegí **Electron** como framework multiplataforma para escritorio.

Electron combina **Node.js** (proceso principal, con acceso al sistema
operativo) con **Chromium** (motor de renderizado, para la interfaz). Eso
significa que cualquier página web —HTML, CSS y JavaScript, exactamente lo
que ya sé construir— se puede convertir en una app de escritorio real para
Windows, macOS y Linux **sin reescribir nada de la interfaz**.

**Motivos concretos de la elección:**

- **Cero curva de aprendizaje adicional en la interfaz**: la app (`app/`)
  es HTML/CSS/JS puro, el mismo stack que ya uso en mis proyectos web.
  Electron solo la "envuelve" en una ventana nativa.
- **No requiere build ni bundler** (Webpack/Vite): `main.js` carga el
  `index.html` directo con `loadFile()`, lo que simplifica la configuración
  para un primer proyecto.
- **Un mismo código para los tres sistemas operativos.**
- **Adopción real en la industria**: VS Code, Slack y Discord están
  construidos con Electron.
- **Demuestra la integración Node ↔ interfaz** que pide el título de la
  actividad: `electron/preload.js` usa el módulo nativo de Node `os` para
  leer datos del sistema (versión, plataforma) y los expone de forma segura
  a la página con `contextBridge` — se ve reflejado en vivo como una
  insignia verde en la barra lateral cuando la app corre en modo escritorio.

---

## 2. Requisitos previos de instalación

| Herramienta | Versión mínima | Verificar con |
|---|---|---|
| Node.js (incluye npm) | 18 LTS o superior | `node -v` y `npm -v` |
| Git | cualquiera reciente | `git --version` |
| Visual Studio Code | cualquiera reciente | — |
| Sistema operativo | Windows 10/11, macOS 12+ o Linux (Ubuntu 20.04+) | — |

**Extensiones recomendadas de VS Code:**
- *Live Server* — para previsualizar `app/index.html` como página web con
  recarga automática mientras se edita.
- *ESLint* — detecta errores de sintaxis y buenas prácticas en JavaScript.
- *Prettier* — formatea el código automáticamente al guardar.

**Notas por sistema operativo:**
- **Windows**: si `npm install` falla al compilar dependencias nativas,
  instalar las *Build Tools for Visual Studio* (paquete "Desktop development
  with C++").
- **Linux**: Electron requiere algunas librerías del sistema para poder
  abrir su ventana. En distros basadas en Debian/Ubuntu:
  `sudo apt install libnss3 libatk1.0-0 libgtk-3-0`.
- **macOS**: no requiere pasos adicionales, pero la primera vez que se
  ejecuta la app puede pedir autorización en *Preferencias del Sistema >
  Seguridad*.

---

## 3. Pasos detallados de la configuración

### Paso 1 — Verificar Node.js
```bash
node -v      # debe mostrar v18.x.x o superior
npm -v
```
Si no está instalado, descargar el instalador LTS desde
[nodejs.org](https://nodejs.org) y seguir el asistente.

### Paso 2 — Clonar el proyecto
```bash
git clone <URL-del-repositorio>
cd upds-escritorio
```

### Paso 3 — Instalar dependencias
```bash
npm install
```
Descarga Electron dentro de `node_modules/` (por eso esa carpeta no se sube
al repositorio, ver `.gitignore`).

### Paso 4 — Ejecutar la app de escritorio
```bash
npm start
```
Se abre una ventana nativa con el gestor académico UPDS. En la barra lateral,
abajo, aparece una insignia verde confirmando que está corriendo en modo
escritorio, con la versión de Node.js activa.

### Paso 5 (alternativa) — Ver solo la página web, sin Electron
Abrir `app/index.html` directamente con doble clic, o con la extensión
*Live Server* de VS Code. Sirve para probar y editar la interfaz sin esperar
a que abra Electron en cada cambio.

### Paso 6 — Generar el instalador de escritorio (opcional)
```bash
npm run dist    # si se agrega electron-builder al script "dist" en package.json
```

---

## 4. Estructura del proyecto

```
upds-escritorio/
├── app/                  # La aplicación en sí: HTML/CSS/JS puro
│   ├── index.html         # Panel, materias, horario y pendientes
│   ├── style.css            # Diseño oscuro con animaciones y glassmorphism
│   └── script.js              # Lógica con clases ES6 + localStorage
├── electron/
│   ├── main.js            # Proceso principal: crea la ventana, carga app/index.html
│   └── preload.js          # Puente seguro Node -> página (contextBridge)
├── package.json
└── .gitignore
```

La separación es intencional: `app/` no sabe que existe Electron (podría
publicarse como sitio web tal cual), y `electron/` no contiene ninguna
lógica de negocio, solo la ventana nativa. Esto demuestra haber explorado y
entendido la estructura del proyecto, no solo copiado una plantilla.

---

## 5. Qué hace la aplicación

- **Panel general**: promedio ponderado real (nota × ponderación por
  evaluación), créditos en riesgo (materias bajo 51/100), pendientes
  urgentes.
- **Materias y notas**: registro de evaluaciones por materia con cálculo
  automático de la nota final ponderada.
- **Horario semanal**: bloques de clase por día.
- **Pendientes**: tareas y exámenes con prioridad y fecha límite, marcando
  automáticamente los vencidos.
- Todo se guarda en `localStorage`, así que los datos persisten entre
  sesiones sin necesidad de servidor ni base de datos.

---

## 6. Herramientas utilizadas y su función

- **Node.js**: motor de ejecución de JavaScript fuera del navegador. Corre
  el proceso principal de Electron, con acceso al sistema operativo.
- **npm**: gestor de paquetes; instala Electron y ejecuta los scripts
  definidos en `package.json` (`npm start`).
- **Electron**: separa la app en dos procesos — **main** (Node.js puro, sin
  interfaz) y **renderer** (Chromium, sin acceso directo a Node por
  seguridad) — comunicados mediante `preload.js` con `contextBridge`. Esa
  separación evita que el HTML/JS de la interfaz tenga acceso directo al
  sistema de archivos, lo cual sería un riesgo de seguridad.
- **VS Code + Live Server**: permite editar y previsualizar `app/index.html`
  como página web normal, con recarga automática, sin depender de Electron
  durante el desarrollo visual.
- **localStorage (API del navegador)**: persiste los datos del usuario
  (materias, notas, horario, pendientes) en el propio dispositivo, sin
  backend.

---

## 7. Solución de problemas comunes (troubleshooting)

| Problema | Causa probable | Solución |
|---|---|---|
| `npm install` falla con errores de compilación nativa | Faltan herramientas de compilación C++ (Windows) o librerías del sistema (Linux) | Instalar *Build Tools for Visual Studio* en Windows, o las librerías indicadas en la sección de requisitos en Linux |
| La ventana de Electron abre en blanco | Ruta incorrecta al `index.html` en `main.js`, o el archivo fue movido | Verificar que `app/index.html` exista y que `main.js` use `path.join(__dirname, '..', 'app', 'index.html')` |
| No aparece la insignia verde de "modo escritorio" | Se abrió `index.html` directo en un navegador en vez de con `npm start` | Es el comportamiento esperado: la insignia depende de `window.sistema`, que solo existe dentro de Electron gracias a `preload.js` |
| Error de permisos al ejecutar Electron en Linux (`SUID sandbox`) | El binario de Electron requiere permisos especiales de sandbox en algunas distros | Ejecutar con `--no-sandbox` solo en desarrollo, o instalar el paquete `chrome-sandbox` con los permisos correctos |
| Los datos (materias, pendientes) desaparecen | Se borró el almacenamiento del navegador/ventana, o se abrió en modo incógnito | `localStorage` es local al perfil; evitar modo incógnito y no limpiar datos del sitio si se quiere conservar la información |
| `npm start` no reconoce el comando `electron` | No se ejecutó `npm install` antes, o se corrió el comando fuera de la carpeta del proyecto | Verificar que la terminal esté dentro de `upds-escritorio/` y correr `npm install` primero |

---

## 8. Verificación de que todo funciona

1. `npm start` no debe mostrar errores en la terminal.
2. Debe abrirse una ventana de escritorio (no una pestaña de navegador)
   con el gestor académico UPDS ya cargado.
3. En la barra lateral debe verse la insignia verde con la versión de
   Node.js activa (confirma que `preload.js` y `contextBridge` funcionan).
4. Agregar una materia, una evaluación, un bloque de horario y un pendiente
   debe reflejarse de inmediato en el Panel general.
5. Cerrar y volver a abrir la app: los datos deben seguir ahí (persistencia
   con `localStorage`).
