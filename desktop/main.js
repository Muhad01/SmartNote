// SmartNote desktop: runs the built web app locally and opens it in a window.
// Ctrl+Shift+Q (Cmd+Shift+Q on macOS) works anywhere on the computer: it takes a screenshot,
// brings SmartNote to the front and opens Scan, where you crop the question and pick Ask / Solve / Practice.
const { app, BrowserWindow, desktopCapturer, globalShortcut, screen, shell } = require("electron");
const http = require("http");
const path = require("path");

const ROOT = path.join(__dirname, "..");
// A fixed port keeps the same browser storage (your notes) between launches.
const PORT = Number(process.env.SMARTNOTE_PORT || 47811);
const SHORTCUT = "CommandOrControl+Shift+Q";
let win;

async function startServer() {
  const next = require(require.resolve("next", { paths: [ROOT] }));
  const nextApp = next({ dir: ROOT, dev: false });
  await nextApp.prepare();
  const handle = nextApp.getRequestHandler();
  await new Promise((ok, fail) => {
    const server = http.createServer((req, res) => handle(req, res));
    server.once("error", fail);
    server.listen(PORT, "127.0.0.1", ok);
  });
}

async function capture() {
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const size = { width: Math.round(display.size.width * display.scaleFactor), height: Math.round(display.size.height * display.scaleFactor) };
  const sources = await desktopCapturer.getSources({ types: ["screen"], thumbnailSize: size });
  const src = sources.find((s) => s.display_id === String(display.id)) || sources[0];
  if (!src || !win) return;
  const png = src.thumbnail.toPNG();
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
  win.webContents.send("capture", png);
}

app.whenReady().then(async () => {
  try { await startServer(); }
  catch (e) {
    console.error(`Could not start SmartNote on port ${PORT}. Run "npm run build" in the project folder first, or set SMARTNOTE_PORT.`, e);
    app.quit();
    return;
  }
  win = new BrowserWindow({
    width: 1400, height: 900, title: "SmartNote", backgroundColor: "#f7f6f3",
    icon: path.join(ROOT, "public", "icon-512.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true },
  });
  win.removeMenu();
  // Links to other sites open in the normal browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(`http://127.0.0.1:${PORT}`) || url.startsWith("blob:")) return { action: "allow" };
    void shell.openExternal(url);
    return { action: "deny" };
  });
  await win.loadURL(`http://127.0.0.1:${PORT}/`);
  if (!globalShortcut.register(SHORTCUT, () => void capture())) console.warn(`${SHORTCUT} is taken by another app.`);
});

app.on("will-quit", () => globalShortcut.unregisterAll());
app.on("window-all-closed", () => app.quit());
