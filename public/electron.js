const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');
const isDev = require('electron-is-dev');
const fs = require('fs').promises;

// Track current copy operations for cleanup
let activeCopyOperations = new Map();
let isShuttingDown = false;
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
  
  // Force production mode if NODE_ENV is production or build exists
  const forceProduction = process.env.NODE_ENV === 'production' || require('fs').existsSync(path.join(__dirname, '../build/index.html'));
  
  if (isDev && !forceProduction) {
    startUrl = 'http://localhost:3000';
  } else {
    // In production, determine the correct path for the build files
    const isPackaged = app.isPackaged;
    let indexPath;
    
    if (isPackaged) {
      // When the app is packaged, use the resources path
      indexPath = path.join(process.resourcesPath, 'app.asar', 'build', 'index.html');
      
      // If the above doesn't exist, try without app.asar (for unpacked apps)
      if (!require('fs').existsSync(indexPath)) {
        indexPath = path.join(process.resourcesPath, 'build', 'index.html');
      }
      
      // Another fallback for different packaging scenarios
      if (!require('fs').existsSync(indexPath)) {
        indexPath = path.join(__dirname, '..', 'build', 'index.html');
      }
    } else {
      // For unpackaged production builds (npm run build)
      indexPath = path.join(__dirname, '../build/index.html');
    }
    
    startUrl = `file://${indexPath}`;
  }
  
  console.log('Loading URL:', startUrl);
  console.log('isDev:', isDev);
  console.log('isPackaged:', app.isPackaged);
  console.log('__dirname:', __dirname);
  console.log('process.resourcesPath:', process.resourcesPath);
  
  mainWindow.loadURL(startUrl);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    
    // Open DevTools in development AND temporarily in production for debugging
    if (isDev || true) { // Temporarily enable for debugging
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
    handleAppShutdown();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Handle app shutdown gracefully
app.on('before-quit', async (event) => {
  if (activeCopyOperations.size > 0 && !isShuttingDown) {
    event.preventDefault();
    
    const response = await dialog.showMessageBox(null, {
      type: 'warning',
      buttons: ['Force Quit', 'Cancel'],
      defaultId: 1,
      title: 'Copy in Progress',
      message: 'Files are still being copied. Quitting now may leave incomplete files.',
      detail: 'Incomplete files will be automatically cleaned up. Do you want to quit anyway?'
    });
    
    if (response.response === 0) { // Force Quit
      await handleAppShutdown();
      app.quit();
    }
  } else {
    await handleAppShutdown();
  }
});

async function handleAppShutdown() {
  isShuttingDown = true;
  await cleanupIncompleteFiles();
  console.log('App shutdown complete');
}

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
    const videoExtensions = ['.mp4', '.avi', '.mov', '.mkv', '.wmv', '.flv', '.webm'];
    const videoFiles = [];
    
    // Check if this is an MTP path (starts with \\)
    if (folderPath.startsWith('\\\\')) {
      console.log('Detected MTP path:', folderPath);
      
      // Use PowerShell to list files in MTP location
      try {
        const { execSync } = require('child_process');
        const psCommand = `Get-ChildItem -Path "${folderPath}" -File | Where-Object {$_.Extension -match "\\.(mp4|avi|mov|mkv|wmv|flv|webm)$"} | Select-Object Name, FullName, Length`;
        const result = execSync(`powershell -Command "${psCommand}"`, { 
          encoding: 'utf8', 
          timeout: 10000 
        });
        
        if (result && result.includes('Name')) {
          const lines = result.split('\\n').filter(line => line.trim() && !line.includes('Name') && !line.includes('---'));
          for (const line of lines) {
            const parts = line.trim().split(/\\s+/);
            if (parts.length >= 3) {
              const fileName = parts[0];
              const fileSize = parseInt(parts[parts.length - 1]) || 0;
              const ext = path.extname(fileName).toLowerCase();
              
              videoFiles.push({
                name: fileName,
                path: path.join(folderPath, fileName),
                size: fileSize,
                extension: ext
              });
            }
          }
        }
      } catch (mtpError) {
        console.warn('MTP file listing failed, trying alternative method:', mtpError.message);
        
        // Alternative: Try using dir command for network paths
        try {
          const { execSync } = require('child_process');
          const dirResult = execSync(`dir "${folderPath}" /b`, { 
            encoding: 'utf8', 
            timeout: 5000 
          });
          
          if (dirResult) {
            const fileNames = dirResult.trim().split('\\n');
            for (const fileName of fileNames) {
              const cleanName = fileName.trim();
              if (cleanName) {
                const ext = path.extname(cleanName).toLowerCase();
                if (videoExtensions.includes(ext)) {
                  videoFiles.push({
                    name: cleanName,
                    path: path.join(folderPath, cleanName),
                    size: 0, // Size unknown for MTP
                    extension: ext
                  });
                }
              }
            }
          }
        } catch (dirError) {
          console.error('Directory listing also failed:', dirError.message);
          throw new Error('Cannot access MTP device files. Please ensure the device is connected and in file transfer mode.');
        }
      }
    } else {
      // Standard file system access
      const files = await fs.readdir(folderPath);
      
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

// Add MTP device detection handler
ipcMain.handle('get-mtp-devices', async () => {
  try {
    const devices = [];
    const { execSync } = require('child_process');
    
    // Method 1: Check for MTP devices using PowerShell
    try {
      const mtpCommand = 'powershell "Get-PnpDevice | Where-Object {$_.Class -eq \'WPD\' -and $_.Status -eq \'OK\'} | Select-Object FriendlyName"';
      const mtpOutput = execSync(mtpCommand, { encoding: 'utf8', timeout: 5000 });
      
      if (mtpOutput && mtpOutput.includes('FriendlyName')) {
        const lines = mtpOutput.split('\n').filter(line => line.trim() && !line.includes('FriendlyName') && !line.includes('---'));
        for (const line of lines) {
          const deviceName = line.trim();
          if (deviceName && deviceName.length > 0) {
            devices.push({
              friendlyName: deviceName,
              type: 'mtp',
              path: 'mtp-device'
            });
          }
        }
      }
    } catch (error) {
      console.warn('MTP detection failed:', error.message);
    }
    
    // Method 2: Check for portable devices via WMI
    try {
      const portableCommand = 'wmic logicaldisk where "drivetype=5" get deviceid,volumename';
      const portableOutput = execSync(portableCommand, { encoding: 'utf8', timeout: 5000 });
      
      if (portableOutput && !portableOutput.includes('No Instance')) {
        const lines = portableOutput.split('\n').filter(line => line.trim() && !line.includes('DeviceID'));
        for (const line of lines) {
          const parts = line.trim().split(/\s+/);
          if (parts.length >= 1 && parts[0]) {
            const deviceName = parts[1] || 'Portable Device';
            // Avoid duplicates
            if (!devices.some(d => d.friendlyName === deviceName)) {
              devices.push({
                friendlyName: deviceName,
                type: 'portable',
                path: parts[0]
              });
            }
          }
        }
      }
    } catch (error) {
      console.warn('Portable device detection failed:', error.message);
    }
    
    console.log('Detected MTP/Portable devices:', devices);
    return devices;
  } catch (error) {
    console.error('Error detecting MTP devices:', error);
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

ipcMain.handle('file-exists', async (event, filePath) => {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
});

ipcMain.handle('get-file-stats', async (event, filePath) => {
  try {
    const stats = await fs.stat(filePath);
    return {
      size: stats.size,
      created: stats.birthtime,
      modified: stats.mtime
    };
  } catch (error) {
    throw new Error(`Could not get file stats: ${error.message}`);
  }
});

ipcMain.handle('copy-file', async (event, sourceFile, destinationPath, autoDelete = false) => {
  return await copyFileWithRetry(sourceFile, destinationPath, 0, autoDelete);
});

// Function to copy file with progress tracking
async function copyFileWithProgress(sourcePath, destPath, totalSize) {
  return new Promise((resolve, reject) => {
    const readStream = require('fs').createReadStream(sourcePath);
    const writeStream = require('fs').createWriteStream(destPath);
    let copiedSize = 0;
    
    // Track this operation for cleanup
    const operationId = Date.now() + Math.random();
    activeCopyOperations.set(operationId, { destPath, writeStream, readStream });
    
    readStream.on('data', (chunk) => {
      copiedSize += chunk.length;
      const progress = Math.round((copiedSize / totalSize) * 100);
      
      // Send progress to renderer
      if (BrowserWindow.getAllWindows().length > 0 && !isShuttingDown) {
        BrowserWindow.getAllWindows()[0].webContents.send('file-copy-progress', {
          progress,
          copiedSize,
          totalSize,
          fileName: path.basename(destPath)
        });
      }
    });
    
    readStream.on('error', (error) => {
      cleanup(operationId);
      reject(error);
    });
    
    writeStream.on('error', (error) => {
      cleanup(operationId);
      reject(error);
    });
    
    writeStream.on('finish', () => {
      cleanup(operationId);
      resolve();
    });
    
    const cleanup = (opId) => {
      activeCopyOperations.delete(opId);
      try {
        readStream.destroy();
        writeStream.destroy();
      } catch (e) {
        console.warn('Error cleaning up streams:', e);
      }
    };
    
    readStream.pipe(writeStream);
  });
}

// Clean up incomplete files
async function cleanupIncompleteFiles() {
  console.log('Cleaning up incomplete file operations...');
  
  for (const [operationId, operation] of activeCopyOperations) {
    try {
      // Close streams
      if (operation.readStream) operation.readStream.destroy();
      if (operation.writeStream) operation.writeStream.destroy();
      
      // Check if destination file exists and is incomplete (0 bytes or very small)
      try {
        const stats = await fs.stat(operation.destPath);
        if (stats.size < 1024) { // Less than 1KB, likely incomplete
          console.log(`Removing incomplete file: ${operation.destPath}`);
          await fs.unlink(operation.destPath);
        }
      } catch (statError) {
        // File might not exist, that's ok
        console.log(`File ${operation.destPath} does not exist or already cleaned up`);
      }
    } catch (error) {
      console.error(`Error cleaning up operation ${operationId}:`, error);
    }
  }
  
  activeCopyOperations.clear();
}

// Helper function for recursive retry with progress tracking
async function copyFileWithRetry(sourceFile, destinationPath, retryCount = 0, autoDelete = false) {
  try {
    const destFile = path.join(destinationPath, sourceFile.name);
    
    // Ensure destination directory exists
    await fs.mkdir(destinationPath, { recursive: true });
    
    // Get file size for progress calculation
    const sourceStats = await fs.stat(sourceFile.path);
    const totalSize = sourceStats.size;
    
    // Copy file with progress tracking
    await copyFileWithProgress(sourceFile.path, destFile, totalSize);
    
    // Verify copy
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
ipcMain.handle('check-folders-exist', async (event, usbPath, folderNames) => {
  try {
    const folders = folderNames || ['Other']; // Use provided folder names or fallback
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

// IPC Handler to clean up incomplete files from previous sessions
ipcMain.handle('cleanup-incomplete-files', async (event, usbPath) => {
  try {
    console.log('Checking for incomplete files in:', usbPath);
    const stats = await fs.stat(usbPath);
    if (!stats.isDirectory()) return { cleaned: 0 };

    const cleanedFiles = [];
    
    async function scanDirectory(dirPath) {
      try {
        const items = await fs.readdir(dirPath);
        
        for (const item of items) {
          const itemPath = path.join(dirPath, item);
          const itemStats = await fs.stat(itemPath);
          
          if (itemStats.isDirectory()) {
            await scanDirectory(itemPath); // Recursively scan subdirectories
          } else {
            // Check if file is incomplete (very small or 0 bytes)
            const videoExtensions = ['.mp4', '.avi', '.mov', '.mkv', '.wmv', '.flv', '.webm'];
            const isVideoFile = videoExtensions.some(ext => 
              itemPath.toLowerCase().endsWith(ext)
            );
            
            if (isVideoFile && itemStats.size < 1024) { // Less than 1KB, likely incomplete
              console.log(`Removing incomplete file: ${itemPath}`);
              await fs.unlink(itemPath);
              cleanedFiles.push(path.basename(itemPath));
            }
          }
        }
      } catch (error) {
        console.error(`Error scanning directory ${dirPath}:`, error);
      }
    }
    
    await scanDirectory(usbPath);
    
    return { 
      success: true, 
      cleaned: cleanedFiles.length,
      files: cleanedFiles 
    };
  } catch (error) {
    console.error('Error cleaning incomplete files:', error);
    return { success: false, error: error.message };
  }
});