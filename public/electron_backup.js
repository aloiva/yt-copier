const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');
const isDev = require('electron-is-dev');
const fs = require('fs').promises;

let mainWindow;

function createWindow() {
  // Create the browser window with elderly-friendly dimensions
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 1000,
    minHeight: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: false
    },
    show: false,
    icon: path.join(__dirname, '../build/icon.png'),
    titleBarStyle: 'default'
  });

  // Load the app
  const startUrl = isDev 
    ? 'http://localhost:3000' 
    : `file://${path.join(__dirname, '../build/index.html')}`;
  
  mainWindow.loadURL(startUrl);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    
    // Open DevTools in development
    if (isDev) {
      mainWindow.webContents.openDevTools();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// App event listeners
app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// IPC Handlers for file operations
ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  
  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths[0];
  }
  return null;
});

ipcMain.handle('get-video-files', async (event, folderPath) => {
  try {
    const files = await fs.readdir(folderPath);
    const videoExtensions = ['.mp4', '.avi', '.mov', '.mkv', '.wmv', '.flv', '.webm'];
    
    const videoFiles = [];
    
    for (const file of files) {
      const fullPath = path.join(folderPath, file);
      const stat = await fs.stat(fullPath);
      
      if (stat.isFile()) {
        const ext = path.extname(file).toLowerCase();
        if (videoExtensions.includes(ext)) {
          videoFiles.push({
            name: file,
            path: fullPath,
            size: stat.size,
            extension: ext
          });
        }
      }
    }
    
    return videoFiles;
  } catch (error) {
    console.error('Error reading video files:', error);
    return [];
  }
});

ipcMain.handle('get-usb-drives', async () => {
  try {
    // Simple USB detection for Windows
    const drives = [];
    const driveLetters = ['D:', 'E:', 'F:', 'G:', 'H:', 'I:', 'J:', 'K:'];
    
    for (const drive of driveLetters) {
      try {
        await fs.access(drive);
        drives.push(drive);
      } catch {
        // Drive doesn't exist, skip
      }
    }
    
    return drives;
  } catch (error) {
    console.error('Error detecting USB drives:', error);
    return [];
  }
});

ipcMain.handle('copy-file', async (event, sourceFile, destinationPath, retryCount = 0) => {
  try {
    const destFile = path.join(destinationPath, sourceFile.name);
    
    // Ensure destination directory exists
    await fs.mkdir(destinationPath, { recursive: true });
    
    // Copy file
    await fs.copyFile(sourceFile.path, destFile);
    
    // Verify copy
    const sourceStats = await fs.stat(sourceFile.path);
    const destStats = await fs.stat(destFile);
    
    if (sourceStats.size !== destStats.size) {
      throw new Error('File size mismatch after copy');
    }
    
    return {
      success: true,
      retries: retryCount,
      destination: destFile
    };
    
  } catch (error) {
    console.error(`Copy error (attempt ${retryCount + 1}):`, error);
    
    if (retryCount < 3) {
      // Retry after a short delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      return await copyFileWithRetry(sourceFile, destinationPath, retryCount + 1);
    }
    
    return {
      success: false,
      error: error.message,
      retries: retryCount
    };
  }
});

// Helper function for recursive retry
async function copyFileWithRetry(sourceFile, destinationPath, retryCount = 0) {
  try {
    const destFile = path.join(destinationPath, sourceFile.name);
    
    // Ensure destination directory exists
    await fs.mkdir(destinationPath, { recursive: true });
    
    // Copy file
    await fs.copyFile(sourceFile.path, destFile);
    
    // Verify copy
    const sourceStats = await fs.stat(sourceFile.path);
    const destStats = await fs.stat(destFile);
    
    if (sourceStats.size !== destStats.size) {
      throw new Error('File size mismatch after copy');
    }
    
    return {
      success: true,
      retries: retryCount,
      destination: destFile
    };
    
  } catch (error) {
    console.error(`Copy error (attempt ${retryCount + 1}):`, error);
    
    if (retryCount < 3) {
      // Retry after a short delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      return await copyFileWithRetry(sourceFile, destinationPath, retryCount + 1);
    }
    
    return {
      success: false,
      error: error.message,
      retries: retryCount
    };
  }
}