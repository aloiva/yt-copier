const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  getVideoFiles: (folderPath) => ipcRenderer.invoke('get-video-files', folderPath),
  getUSBDrives: () => ipcRenderer.invoke('get-usb-drives'),
  getMTPDevices: () => ipcRenderer.invoke('get-mtp-devices'),
  copyFile: (sourceFile, destinationPath, autoDelete = false) => ipcRenderer.invoke('copy-file', sourceFile, destinationPath, autoDelete),
  
  // File system helpers - moved to main process
  joinPath: (...paths) => ipcRenderer.invoke('join-path', ...paths),
  getBasename: (filePath) => ipcRenderer.invoke('get-basename', filePath),
  fileExists: (filePath) => ipcRenderer.invoke('file-exists', filePath),
  getFileStats: (filePath) => ipcRenderer.invoke('get-file-stats', filePath),
  
  // Folder management
  checkFoldersExist: (usbPath, folderNames) => ipcRenderer.invoke('check-folders-exist', usbPath, folderNames),
  createFolders: (usbPath, foldersToCreate) => ipcRenderer.invoke('create-folders', usbPath, foldersToCreate),
  
  // File cleanup
  cleanupIncompleteFiles: (usbPath) => ipcRenderer.invoke('cleanup-incomplete-files', usbPath),
  
  // Cleanup functions
  cleanupIncompleteFiles: (usbPath) => ipcRenderer.invoke('cleanup-incomplete-files', usbPath),
  
  // File progress events
  onFileProgress: (callback) => {
    ipcRenderer.on('file-copy-progress', callback);
  },
  removeFileProgressListener: (callback) => {
    ipcRenderer.removeListener('file-copy-progress', callback);
  }
});