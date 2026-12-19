import { app, BrowserWindow, Menu, nativeTheme, session } from 'electron'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { Store } from './database'
import { registerIpc, openExternalSafe, TITLEBAR } from './ipc'

const DEV_URL = process.env.VITE_DEV_SERVER_URL
const SMOKE = process.env.MYSPACE_SMOKE === '1'

// Data always lives in %APPDATA%\MySpace (never in the install folder, so updates cannot delete it).
app.setName('MySpace')
app.setPath('userData', process.env.MYSPACE_USER_DATA || path.join(app.getPath('appData'), 'MySpace'))

const INDEX_FILE = path.join(__dirname, '..', '..', 'dist', 'index.html')
const INDEX_URL = pathToFileURL(INDEX_FILE).toString()
const isAppUrl = (url: string): boolean =>
  url.split('#')[0] === INDEX_URL || (!!DEV_URL && (url === DEV_URL || url.startsWith(DEV_URL + '/')))

let win: BrowserWindow | null = null
let store: Store

function createWindow(): void {
  const settings = store.getSettings()
  nativeTheme.themeSource = settings.theme as 'light' | 'dark' | 'system'
  const c = nativeTheme.shouldUseDarkColors ? TITLEBAR.dark : TITLEBAR.light

  win = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 1000,
    minHeight: 640,
    show: false,
    title: 'MySpace',
    backgroundColor: c.color,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: { ...c, height: 36 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
    },
  })

  win.once('ready-to-show', () => win?.show())
  win.on('closed', () => { win = null })

  // Never navigate away from the app; links open in the normal browser (http/https only).
  win.webContents.setWindowOpenHandler(({ url }) => { openExternalSafe(url); return { action: 'deny' } })
  win.webContents.on('will-navigate', (e, url) => {
    if (!isAppUrl(url)) { e.preventDefault(); openExternalSafe(url) }
  })

  if (DEV_URL) void win.loadURL(DEV_URL)
  else void win.loadFile(INDEX_FILE)

  if (SMOKE) void import('./smoke').then((m) => m.runSmoke(win!, store))
}

const gotLock = SMOKE ? true : app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus() }
  })

  app.on('web-contents-created', (_e, contents) => {
    contents.on('will-attach-webview', (e) => e.preventDefault())
  })

  void app.whenReady().then(() => {
    Menu.setApplicationMenu(null)
    session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false))
    session.defaultSession.setPermissionCheckHandler(() => false)

    store = new Store(path.join(app.getPath('userData'), 'data', 'myspace.db'))
    registerIpc(store, () => win, isAppUrl)
    createWindow()

    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
  })

  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
  app.on('before-quit', () => { store?.close() })
}
