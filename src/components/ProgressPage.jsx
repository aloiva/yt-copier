import React, { useState, useEffect } from 'react';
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
    timeRemaining: 0
  });
  const [completedFiles, setCompletedFiles] = useState([]);
  const [failedFiles, setFailedFiles] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (isRunning && copyProgress.status === 'preparing') {
      startCopying();
    }
  }, [isRunning]);

  const startCopying = async () => {
    setCopyProgress(prev => ({ ...prev, status: 'copying' }));
    
    for (let i = 0; i < appState.classifiedFiles.length; i++) {
      const file = appState.classifiedFiles[i];
      
      setCopyProgress(prev => ({
        ...prev,
        currentFile: file.name,
        currentIndex: i,
        currentRetries: 0
      }));

      try {
        // Create destination path using the electronAPI
        const destPath = await window.electronAPI.joinPath(appState.usbFolderPath, file.folder);
        
        // Copy file with retry logic
        const result = await window.electronAPI.copyFile(file, destPath, appState.autoDelete);
        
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
    
    setCopyProgress(prev => ({ ...prev, status: 'completed', currentFile: '' }));
  };

  const handleStartCopy = () => {
    setIsRunning(true);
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

  return (
    <div>
      <div className="card">
        <h2 className="card-title">🚀 Step 3: Copying Progress</h2>
        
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
              {copyProgress.currentRetries > 0 && (
                <div className="status status-warning">
                  🔄 Retry attempt: {copyProgress.currentRetries}/3
                </div>
              )}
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
    </div>
  );
};

export default ProgressPage;