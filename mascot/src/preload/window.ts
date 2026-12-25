import { contextBridge, ipcRenderer, webUtils } from 'electron';

contextBridge.exposeInMainWorld('brokWindow', {
  pathOf: (file: File) => webUtils.getPathForFile(file),
  pickFolders: () => ipcRenderer.invoke('pick-folders'),
});
