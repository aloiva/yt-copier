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
    icon: path.join(__dirname, '../public/logo.png'),
    titleBarStyle: 'default'
  });

  // Load the app
  let startUrl;
  
  if (isDev) {
    startUrl = 'http://localhost:3000';
  } else {
    // In production, load from the build folder
    startUrl = `file://${path.join(__dirname, '../build/index.html')}`;
    
    // Alternative path for packaged app
    if (!require('fs').existsSync(path.join(__dirname, '../build/index.html'))) {
      startUrl = `file://${path.join(__dirname, './build/index.html')}`;
    }
  }
  
  console.log('Loading URL:', startUrl);
  console.log('isDev:', isDev);
  console.log('__dirname:', __dirname);
  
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

// Add path operation handlers right after other IPC handlers
ipcMain.handle('join-path', async (event, ...paths) => {
  console.log('join-path called with:', paths);
  const result = path.join(...paths);
  console.log('join-path result:', result);
  return result;
});

ipcMain.handle('get-basename', async (event, filePath) => {
  return path.basename(filePath);
});

ipcMain.handle('copy-file', async (event, sourceFile, destinationPath, autoDelete = false) => {
  return await copyFileWithRetry(sourceFile, destinationPath, 0, autoDelete);
});

// Helper function for recursive retry
async function copyFileWithRetry(sourceFile, destinationPath, retryCount = 0, autoDelete = false) {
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
    
    // Auto-delete original file if requested and copy was successful
    if (autoDelete) {
      try {
        await fs.unlink(sourceFile.path);
        console.log(`Auto-deleted original file: ${sourceFile.path}`);
      } catch (deleteError) {
        console.error(`Warning: Could not delete original file: ${deleteError.message}`);
        // Don't fail the entire operation if delete fails
      }
    }
    
    return {
      success: true,
      retries: retryCount,
      destination: destFile,
      autoDeleted: autoDelete
    };
    
  } catch (error) {
    console.error(`Copy error (attempt ${retryCount + 1}):`, error);
    
    if (retryCount < 3) {
      // Retry after a short delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      return await copyFileWithRetry(sourceFile, destinationPath, retryCount + 1, autoDelete);
    }
    
    return {
      success: false,
      error: error.message,
      retries: retryCount,
      autoDeleted: false
    };
  }
}

// Add handlers for folder management
ipcMain.handle('check-folders-exist', async (event, usbPath) => {
  try {
    const folders = ['Class 7', 'Class 8', 'Class 9'];
    const folderStatus = {};
    
    for (const folder of folders) {
      const folderPath = path.join(usbPath, folder);
      try {
        await fs.access(folderPath);
        folderStatus[folder] = true;
      } catch {
        folderStatus[folder] = false;
      }
    }
    
    return folderStatus;
  } catch (error) {
    console.error('Error checking folders:', error);
    return {};
  }
});

ipcMain.handle('create-folders', async (event, usbPath, foldersToCreate) => {
  try {
    const results = {};
    
    for (const folder of foldersToCreate) {
      const folderPath = path.join(usbPath, folder);
      try {
        await fs.mkdir(folderPath, { recursive: true });
        results[folder] = { success: true };
      } catch (error) {
        results[folder] = { success: false, error: error.message };
      }
    }
    
    return results;
  } catch (error) {
    console.error('Error creating folders:', error);
    return {};
  }
});