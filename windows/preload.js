// ponte segura entre a tela do CFF e o Windows (salvar e copiar)
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("cffDesk", {
  salvar: (nome, b64, filtro) => ipcRenderer.invoke("cff:salvar", { nome, b64, filtro }),
  copiarImagem: dataUrl => ipcRenderer.invoke("cff:copiarImagem", dataUrl),
  copiarTexto: t => ipcRenderer.invoke("cff:copiarTexto", t),
  backupAuto: (nome, json) => ipcRenderer.invoke("cff:backupAuto", nome, json)
});
