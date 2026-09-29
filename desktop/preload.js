// The only thing the page gets from the desktop app: screenshots from the global shortcut.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("smartnoteDesktop", {
  onCapture: (cb) => ipcRenderer.on("capture", (_e, png) => cb(png)),
});
