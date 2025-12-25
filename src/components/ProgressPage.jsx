import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

const ProgressPage = ({ appState, updateAppState }) => {
  const [copyProgress, setCopyProgress] = useState({
    currentFile: '',
    currentIndex: 0,
    completed: 0,
    failed: 0,
    total: appState.classifiedFiles.length,
    currentRetries: 0,
    status: 'preparing', // preparing, copying, completed, error
    speed: 0,
    timeRemaining: 0,
    startTime: null,
    lastFileStartTime: null,
    totalBytesToCopy: 0,
    totalBytesCopied: 0
  });
  const [fileProgress, setFileProgress] = useState({
    fileName: '',
    progress: 0,
    copiedSize: 0,
    totalSize: 0
  });
  const [completedFiles, setCompletedFiles] = useState([]);
  const [failedFiles, setFailedFiles] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelCurrentFile, setCancelCurrentFile] = useState(false);
  const [cancelledFiles, setCancelledFiles] = useState([]);
  const [duplicateFiles, setDuplicateFiles] = useState([]);
  const [currentDuplicate, setCurrentDuplicate] = useState(null);
  const [duplicateAction, setDuplicateAction] = useState(null);
  const [showDuplicateDialog, setShowDuplicateDialog] = useState(false);
  const [cleanupMessage, setCleanupMessage] = useState('');
  const [showCleanupMessage, setShowCleanupMessage] = useState(false);
  const navigate = useNavigate();
  
  // Refs for real-time cancellation tracking
  const cancelAllRef = useRef(false);
  const cancelCurrentRef = useRef(false);

  // Check for and clean up incomplete files on mount
  useEffect(() => {
    checkIncompleteFiles();
  }, []);

  async function checkIncompleteFiles() {
    if (appState.usbPath) {
      try {
        const result = await window.electronAPI.cleanupIncompleteFiles(appState.usbPath);
        if (result.success && result.cleaned > 0) {
          setCleanupMessage(`Cleaned up ${result.cleaned} incomplete file(s) from previous session: ${result.files.join(', ')}`);
          setShowCleanupMessage(true);
          // Auto-hide the message after 5 seconds
          setTimeout(() => setShowCleanupMessage(false), 5000);
        }
      } catch (error) {
        console.error('Error checking incomplete files:', error);
      }
    }
  }

  useEffect(() => {
    if (isRunning && copyProgress.status === 'preparing') {
      startCopying();
    }
  }, [isRunning]);

  useEffect(() => {
    // Listen for individual file progress
    const handleFileProgress = (event, data) => {
      setFileProgress({
        fileName: data.fileName,
        progress: data.progress,
        copiedSize: data.copiedSize,
        totalSize: data.totalSize
      });
      
      // Update speed and time remaining calculations
      setCopyProgress(prev => {
        const now = Date.now();
        const timeElapsed = (now - prev.startTime) / 1000; // seconds
        const newTotalBytesCopied = prev.totalBytesCopied + (data.copiedSize - (prev.lastFileCopiedSize || 0));
        const speed = timeElapsed > 0 ? newTotalBytesCopied / timeElapsed : 0; // bytes per second
        const bytesRemaining = prev.totalBytesToCopy - newTotalBytesCopied;
        const timeRemaining = speed > 0 ? Math.round(bytesRemaining / speed) : 0;
        
        return {
          ...prev,
          speed,
          timeRemaining,
          totalBytesCopied: newTotalBytesCopied,
          lastFileCopiedSize: data.copiedSize
        };
      });
    };

    // Add listener if electronAPI is available
    if (window.electronAPI && window.electronAPI.onFileProgress) {
      window.electronAPI.onFileProgress(handleFileProgress);
    } else {
      // Fallback: listen directly to electron events
      window.addEventListener('file-copy-progress', handleFileProgress);
    }

    return () => {
      // Cleanup
      if (window.electronAPI && window.electronAPI.removeFileProgressListener) {
        window.electronAPI.removeFileProgressListener(handleFileProgress);
      } else {
        window.removeEventListener('file-copy-progress', handleFileProgress);
      }
    };
  }, []);

  const startCopying = async () => {
    const startTime = Date.now();
    
    // Calculate total bytes to copy
    let totalBytes = 0;
    for (const file of appState.classifiedFiles) {
      try {
        const stats = await window.electronAPI.getFileStats(file.path);
        totalBytes += stats.size;
      } catch (error) {
        console.warn('Could not get file size for:', file.name);
      }
    }
    
    setCopyProgress(prev => ({ 
      ...prev, 
      status: 'copying',
      startTime,
      totalBytesToCopy: totalBytes,
      totalBytesCopied: 0
    }));
    setIsCancelling(false);
    
    // Reset cancellation refs
    cancelAllRef.current = false;
    cancelCurrentRef.current = false;
    
    for (let i = 0; i < appState.classifiedFiles.length; i++) {
      // Check for cancel all using ref
      if (cancelAllRef.current) {
        setCopyProgress(prev => ({ ...prev, status: 'cancelled' }));
        setIsCancelling(false);
        break;
      }
      
      const file = appState.classifiedFiles[i];
      
      setCopyProgress(prev => ({
        ...prev,
        currentFile: file.name,
        currentIndex: i,
        currentRetries: 0
      }));

      // Reset file progress for new file
      setFileProgress({
        fileName: file.name,
        progress: 0,
        copiedSize: 0,
        totalSize: 0
      });
      
      setCancelCurrentFile(false);
      cancelCurrentRef.current = false;

      try {
        // Create destination path using the electronAPI
        const destPath = await window.electronAPI.joinPath(appState.usbFolderPath, file.folder);
        const destFile = await window.electronAPI.joinPath(destPath, file.name);
        
        // Check for duplicates
        const fileExists = await window.electronAPI.fileExists(destFile);
        if (fileExists) {
          // Handle duplicate
          const action = await handleDuplicateFile(file, destFile);
          if (action === 'skip') {
            setCancelledFiles(prev => [...prev, { ...file, reason: 'Duplicate file skipped' }]);
            setCopyProgress(prev => ({ ...prev, failed: prev.failed + 1 }));
            continue;
          }
          if (action === 'cancel') {
            cancelAllRef.current = true;
            setIsCancelling(true);
            break;
          }
          // If 'replace', continue with normal copy
        }
        
        setCopyProgress(prev => ({ ...prev, lastFileStartTime: Date.now() }));
        
        // Copy file with retry logic
        const result = await window.electronAPI.copyFile(file, destPath, appState.autoDelete);
        
        // Check if current file was cancelled using ref
        if (cancelCurrentRef.current) {
          setCancelledFiles(prev => [...prev, { ...file, reason: 'User cancelled' }]);
          setCopyProgress(prev => ({
            ...prev,
            failed: prev.failed + 1
          }));
          setCancelCurrentFile(false);
          continue;
        }
        
        if (result.success) {
          setCompletedFiles(prev => [...prev, { 
            ...file, 
            destination: result.destination,
            autoDeleted: result.autoDeleted 
          }]);
          setCopyProgress(prev => ({
            ...prev,
            completed: prev.completed + 1,
            currentRetries: result.retries
          }));
        } else {
          setFailedFiles(prev => [...prev, { ...file, error: result.error, retries: result.retries }]);
          setCopyProgress(prev => ({
            ...prev,
            failed: prev.failed + 1,
            currentRetries: result.retries
          }));
        }
      } catch (error) {
        console.error('Copy error:', error);
        setFailedFiles(prev => [...prev, { ...file, error: error.message, retries: 0 }]);
        setCopyProgress(prev => ({
          ...prev,
          failed: prev.failed + 1
        }));
      }
      
      // Small delay to show progress
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    // Final status update
    if (!cancelAllRef.current) {
      setCopyProgress(prev => ({ ...prev, status: 'completed', currentFile: '' }));
    } else {
      setCopyProgress(prev => ({ ...prev, status: 'cancelled', currentFile: '' }));
    }
    
    // Reset all cancellation states
    setIsCancelling(false);
    setCancelCurrentFile(false);
    cancelAllRef.current = false;
    cancelCurrentRef.current = false;
    setFileProgress({ fileName: '', progress: 0, copiedSize: 0, totalSize: 0 });
  };

  const handleStartCopy = () => {
    setIsRunning(true);
  };

  const handleCancelCurrentFile = () => {
    cancelCurrentRef.current = true;
    setCancelCurrentFile(true);
  };

  const handleCancelAll = () => {
    cancelAllRef.current = true;
    setIsCancelling(true);
    setCopyProgress(prev => ({ ...prev, status: 'cancelling' }));
  };

  const handleDuplicateFile = async (file, destFile) => {
    return new Promise((resolve) => {
      setCurrentDuplicate({ file, destFile });
      setShowDuplicateDialog(true);
      
      const handleAction = (action) => {
        setShowDuplicateDialog(false);
        setCurrentDuplicate(null);
        resolve(action);
      };
      
      // Store the resolver for button clicks
      setDuplicateAction(() => handleAction);
    });
  };

  const formatTimeRemaining = (seconds) => {
    if (seconds < 60) return `${seconds}s`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    return `${hours}h ${mins}m`;
  };

  const formatSpeed = (bytesPerSecond) => {
    if (bytesPerSecond < 1024) return `${bytesPerSecond.toFixed(1)} B/s`;
    if (bytesPerSecond < 1024 * 1024) return `${(bytesPerSecond / 1024).toFixed(1)} KB/s`;
    return `${(bytesPerSecond / (1024 * 1024)).toFixed(1)} MB/s`;
  };

  const handleRetryFailed = () => {
    // Reset failed files and retry
    const failedFilesList = [...failedFiles];
    setFailedFiles([]);
    
    // Add failed files back to the queue
    updateAppState({ 
      classifiedFiles: failedFilesList 
    });
    
    setCopyProgress({
      currentFile: '',
      currentIndex: 0,
      completed: completedFiles.length,
      failed: 0,
      total: completedFiles.length + failedFilesList.length,
      currentRetries: 0,
      status: 'preparing',
      speed: 0,
      timeRemaining: 0
    });
    
    setIsRunning(true);
  };

  const goBackToClassify = () => {
    navigate('/classify');
  };

  const startOver = () => {
    navigate('/');
  };

  const progressPercentage = copyProgress.total > 0 
    ? Math.round(((copyProgress.completed + copyProgress.failed) / copyProgress.total) * 100)
    : 0;

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div>
      <div className="card">
        <h2 className="card-title">🚀 Step 3: Copying Progress</h2>
        
        {/* Cleanup Message */}
        {showCleanupMessage && (
          <div style={{
            backgroundColor: '#e7f3ff',
            border: '1px solid #b8d7ff',
            borderRadius: '8px',
            padding: '12px',
            marginBottom: '20px',
            color: '#0066cc'
          }}>
            <strong>🧹 Cleanup:</strong> {cleanupMessage}
          </div>
        )}
        
        {/* Overall Progress */}
        <div className="progress-container">
          <div className="progress-text">
            Overall Progress: {copyProgress.completed + copyProgress.failed} of {copyProgress.total} files ({progressPercentage}%)
          </div>
          <div className="progress-bar">
            <div 
              className="progress-fill" 
              style={{ width: `${progressPercentage}%` }}
            ></div>
          </div>
          
          {/* Speed and Time Remaining */}
          {copyProgress.status === 'copying' && copyProgress.speed > 0 && (
            <div style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              marginTop: '10px', 
              fontSize: '14px', 
              color: '#666' 
            }}>
              <span>🚀 Speed: {formatSpeed(copyProgress.speed)}</span>
              <span>⏱️ Time remaining: {formatTimeRemaining(copyProgress.timeRemaining)}</span>
            </div>
          )}
        </div>

        {/* Current Status */}
        <div style={{ 
          background: '#f8f9fa', 
          padding: '20px', 
          borderRadius: '8px', 
          marginTop: '20px' 
        }}>
          {copyProgress.status === 'preparing' && (
            <div className="status status-info">
              ⏳ Preparing to copy files...
              {appState.autoDelete && (
                <div style={{ marginTop: '10px', fontSize: '14px' }}>
                  🗑️ Auto-delete is enabled - original files will be removed after successful copy
                </div>
              )}
            </div>
          )}
          
          {copyProgress.status === 'copying' && copyProgress.currentFile && (
            <div>
              <div style={{ fontSize: '18px', fontWeight: '600', marginBottom: '10px' }}>
                📄 Currently {appState.autoDelete ? 'moving' : 'copying'}: <strong>{copyProgress.currentFile}</strong>
              </div>
              <div style={{ fontSize: '16px', color: '#666', marginBottom: '10px' }}>
                File {copyProgress.currentIndex + 1} of {copyProgress.total}
              </div>
              
              {/* Individual File Progress */}
              {fileProgress.fileName && fileProgress.totalSize > 0 && (
                <div style={{ marginTop: '15px', marginBottom: '15px' }}>
                  <div style={{ fontSize: '14px', color: '#666', marginBottom: '5px' }}>
                    File Progress: {fileProgress.progress}% ({formatFileSize(fileProgress.copiedSize)} / {formatFileSize(fileProgress.totalSize)})
                  </div>
                  <div className="progress-bar" style={{ height: '8px', backgroundColor: '#e9ecef' }}>
                    <div 
                      className="progress-fill" 
                      style={{ 
                        width: `${fileProgress.progress}%`,
                        backgroundColor: '#28a745',
                        transition: 'width 0.3s ease'
                      }}
                    ></div>
                  </div>
                  
                  {/* Cancel buttons */}
                  <div style={{ marginTop: '10px', display: 'flex', gap: '10px' }}>
                    <button 
                      className="btn btn-outline"
                      onClick={handleCancelCurrentFile}
                      disabled={cancelCurrentFile}
                      style={{ fontSize: '14px', padding: '8px 16px' }}
                    >
                      {cancelCurrentFile ? '⏳ Cancelling...' : '⏭️ Skip This File'}
                    </button>
                    <button 
                      className="btn btn-danger"
                      onClick={handleCancelAll}
                      disabled={isCancelling}
                      style={{ fontSize: '14px', padding: '8px 16px' }}
                    >
                      {isCancelling ? '🛑 Cancelling All...' : '🛑 Cancel All'}
                    </button>
                  </div>
                </div>
              )}
              
              {copyProgress.currentRetries > 0 && (
                <div className="status status-warning">
                  🔄 Retry attempt: {copyProgress.currentRetries}/3
                </div>
              )}
            </div>
          )}
          
          {copyProgress.status === 'cancelling' && (
            <div className="status status-warning">
              🛑 Cancelling operation...
            </div>
          )}
          
          {copyProgress.status === 'cancelled' && (
            <div className="status status-warning">
              🛑 Operation cancelled by user
            </div>
          )}
          
          {copyProgress.status === 'completed' && (
            <div className="status status-success">
              ✅ All files processed!
            </div>
          )}
        </div>

        {/* Summary Stats */}
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
          gap: '15px', 
          marginTop: '20px' 
        }}>
          <div className="status status-success">
            ✅ Completed: <strong>{copyProgress.completed}</strong>
          </div>
          {copyProgress.failed > 0 && (
            <div className="status status-error">
              ❌ Failed: <strong>{copyProgress.failed}</strong>
            </div>
          )}
          {cancelledFiles.length > 0 && (
            <div className="status status-warning">
              ⏭️ Skipped: <strong>{cancelledFiles.length}</strong>
            </div>
          )}
          <div className="status status-info">
            📊 Total: <strong>{copyProgress.total}</strong>
          </div>
        </div>
      </div>

      {/* Detailed Results */}
      {(completedFiles.length > 0 || failedFiles.length > 0) && (
        <div className="card">
          <h3 className="card-title">📋 Detailed Results</h3>
          
          {completedFiles.length > 0 && (
            <div style={{ marginBottom: '25px' }}>
              <h4 style={{ color: '#4CAF50', marginBottom: '15px' }}>
                ✅ Successfully {appState.autoDelete ? 'Moved' : 'Copied'} ({completedFiles.length})
              </h4>
              <div style={{ maxHeight: '200px', overflow: 'auto' }}>
                {completedFiles.map((file, index) => (
                  <div key={index} style={{ 
                    padding: '10px', 
                    background: '#f1f8e9', 
                    marginBottom: '5px',
                    borderRadius: '4px',
                    fontSize: '14px'
                  }}>
                    <div>📁 {file.name} → {file.folder}</div>
                    {file.autoDeleted && (
                      <div style={{ color: '#ff6f00', fontSize: '12px', marginTop: '2px' }}>
                        🗑️ Original file deleted from source
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          
          {failedFiles.length > 0 && (
            <div>
              <h4 style={{ color: '#f44336', marginBottom: '15px' }}>
                ❌ Failed to Copy ({failedFiles.length})
              </h4>
              <div style={{ maxHeight: '200px', overflow: 'auto' }}>
                {failedFiles.map((file, index) => (
                  <div key={index} style={{ 
                    padding: '10px', 
                    background: '#ffebee', 
                    marginBottom: '5px',
                    borderRadius: '4px',
                    fontSize: '14px'
                  }}>
                    <div>❌ {file.name}</div>
                    <div style={{ color: '#666', fontSize: '12px' }}>
                      Retries: {file.retries}/3 | Error: {file.error}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          
          {cancelledFiles.length > 0 && (
            <div>
              <h4 style={{ color: '#ff9800', marginBottom: '15px' }}>
                ⏭️ Skipped Files ({cancelledFiles.length})
              </h4>
              <div style={{ maxHeight: '200px', overflow: 'auto' }}>
                {cancelledFiles.map((file, index) => (
                  <div key={index} style={{ 
                    padding: '10px', 
                    background: '#fff3e0', 
                    marginBottom: '5px',
                    borderRadius: '4px',
                    fontSize: '14px'
                  }}>
                    <div>⏭️ {file.name}</div>
                    <div style={{ color: '#666', fontSize: '12px' }}>
                      Reason: {file.reason}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="nav-buttons">
        <button 
          className="btn btn-outline"
          onClick={goBackToClassify}
          disabled={copyProgress.status === 'copying'}
        >
          ⬅️ Back to Classification
        </button>

        <div style={{ display: 'flex', gap: '15px' }}>
          {!isRunning && copyProgress.status === 'preparing' && (
            <button 
              className="btn btn-primary"
              onClick={handleStartCopy}
              style={{ fontSize: '20px', padding: '20px 40px' }}
            >
              🚀 Start {appState.autoDelete ? 'Moving' : 'Copying'}
            </button>
          )}
          
          {copyProgress.status === 'completed' && failedFiles.length > 0 && (
            <button 
              className="btn btn-secondary"
              onClick={handleRetryFailed}
            >
              🔄 Retry Failed Files
            </button>
          )}
          
          {copyProgress.status === 'completed' && (
            <button 
              className="btn btn-primary"
              onClick={startOver}
            >
              🏠 Start Over
            </button>
          )}
        </div>
      </div>
      
      {/* Duplicate File Dialog */}
      {showDuplicateDialog && currentDuplicate && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h3>🔄 Duplicate File Found</h3>
            </div>
            <div className="modal-body">
              <p>The file <strong>{currentDuplicate.file.name}</strong> already exists in the destination.</p>
              <p style={{ fontSize: '14px', color: '#666' }}>
                Destination: {currentDuplicate.destFile}
              </p>
              <div style={{ marginTop: '20px' }}>
                <p>What would you like to do?</p>
              </div>
            </div>
            <div className="modal-footer">
              <button 
                className="btn btn-outline"
                onClick={() => duplicateAction('skip')}
              >
                ⏭️ Skip This File
              </button>
              <button 
                className="btn btn-primary"
                onClick={() => duplicateAction('replace')}
              >
                🔄 Replace Existing
              </button>
              <button 
                className="btn btn-danger"
                onClick={() => duplicateAction('cancel')}
              >
                🛑 Cancel All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProgressPage;