const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  getVideoFiles: (folderPath) => ipcRenderer.invoke('get-video-files', folderPath),
  getUSBDrives: () => ipcRenderer.invoke('get-usb-drives'),
  copyFile: (sourceFile, destinationPath, autoDelete = false) => ipcRenderer.invoke('copy-file', sourceFile, destinationPath, autoDelete),
  
  // File system helpers - moved to main process
  joinPath: (...paths) => ipcRenderer.invoke('join-path', ...paths),
  getBasename: (filePath) => ipcRenderer.invoke('get-basename', filePath),
  
  // Folder management
  checkFoldersExist: (usbPath, folderNames) => ipcRenderer.invoke('check-folders-exist', usbPath, folderNames),
  createFolders: (usbPath, foldersToCreate) => ipcRenderer.invoke('create-folders', usbPath, foldersToCreate)
});