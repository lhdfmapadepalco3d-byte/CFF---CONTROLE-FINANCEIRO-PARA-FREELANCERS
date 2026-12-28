// CFF — Controle Financeiro para Freelancers · versão Windows
// © 2026 Luis Henrique da Fonseca (LHDF). Todos os direitos reservados.
const { app, BrowserWindow, shell, ipcMain, dialog, clipboard, nativeImage } = require("electron");
const path = require("path");
const fs = require("fs");

app.setAppUserModelId("com.lhdf.cff");
if (!app.requestSingleInstanceLock()) app.quit();

let win = null;

function criarJanela() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 380,
    minHeight: 600,
    title: "CFF — Controle Financeiro para Freelancers",
    icon: path.join(__dirname, "build", "icon.png"),
    backgroundColor: "#0b0f16",
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });
  win.removeMenu();
  win.once("ready-to-show", () => win.show());
  win.loadFile(path.join(__dirname, "app", "index.html"));

  // links externos abrem no navegador, nunca dentro do app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith("file:")) {
      e.preventDefault();
      if (/^https?:\/\//.test(url)) shell.openExternal(url);
    }
  });
}

app.on("second-instance", () => {
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
});
app.whenReady().then(criarJanela);
app.on("window-all-closed", () => app.quit());

// salvar arquivo (imagem do fechamento ou projeto) com a janela "Salvar como"
ipcMain.handle("cff:salvar", async (_e, { nome, b64, filtro }) => {
  const limpo = String(nome || "arquivo").replace(/[\\/:*?"<>|]/g, "-");
  const r = await dialog.showSaveDialog(win, {
    title: "Salvar",
    defaultPath: path.join(app.getPath("documents"), limpo),
    filters: [filtro && filtro.extensions ? filtro : { name: "Arquivo", extensions: ["*"] }]
  });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, Buffer.from(String(b64), "base64"));
  return r.filePath;
});
// backup automático semanal em Documentos\CFF\Backups (guarda os 8 mais novos)
ipcMain.handle("cff:backupAuto", (_e, nome, json) => {
  const dir = path.join(app.getPath("documents"), "CFF", "Backups");
  fs.mkdirSync(dir, { recursive: true });
  const arq = path.join(dir, String(nome || "CFF-backup.json").replace(/[\\/:*?"<>|]/g, "-"));
  fs.writeFileSync(arq, String(json), "utf8");
  const velhos = fs.readdirSync(dir).filter(n => /^CFF-backup-.*\.json$/.test(n)).sort().slice(0, -8);
  for (const n of velhos) { try { fs.unlinkSync(path.join(dir, n)); } catch (e) {} }
  return arq;
});
ipcMain.handle("cff:copiarImagem", (_e, dataUrl) => {
  clipboard.writeImage(nativeImage.createFromDataURL(String(dataUrl)));
  return true;
});
ipcMain.handle("cff:copiarTexto", (_e, t) => {
  clipboard.writeText(String(t));
  return true;
});
