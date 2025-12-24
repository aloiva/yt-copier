import React, { useState, useEffect } from 'react';

const FolderSetupModal = ({ usbPath, isOpen, onClose, onComplete }) => {
  const [folderStatus, setFolderStatus] = useState({});
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (isOpen && usbPath) {
      checkFolders();
    }
  }, [isOpen, usbPath]);

  const checkFolders = async () => {
    try {
      setLoading(true);
      const status = await window.electronAPI.checkFoldersExist(usbPath);
      setFolderStatus(status);
    } catch (error) {
      console.error('Error checking folders:', error);
    } finally {
      setLoading(false);
    }
  };

  const createMissingFolders = async () => {
    try {
      setCreating(true);
      const missingFolders = Object.keys(folderStatus).filter(
        folder => !folderStatus[folder]
      );
      
      if (missingFolders.length === 0) {
        onComplete();
        return;
      }

      const results = await window.electronAPI.createFolders(usbPath, missingFolders);
      
      // Check if all folders were created successfully
      const allSuccess = Object.values(results).every(result => result.success);
      
      if (allSuccess) {
        // Refresh folder status
        await checkFolders();
        onComplete();
      } else {
        alert('Some folders could not be created. Please check permissions.');
      }
    } catch (error) {
      console.error('Error creating folders:', error);
      alert('Error creating folders. Please try again.');
    } finally {
      setCreating(false);
    }
  };

  const allFoldersExist = Object.values(folderStatus).every(exists => exists);
  const missingFolders = Object.keys(folderStatus).filter(folder => !folderStatus[folder]);

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000
    }}>
      <div style={{
        backgroundColor: 'white',
        padding: '30px',
        borderRadius: '12px',
        maxWidth: '600px',
        width: '90%',
        boxShadow: '0 10px 30px rgba(0,0,0,0.3)'
      }}>
        <h3 style={{ marginTop: 0, color: '#333', fontSize: '24px' }}>
          📁 USB Folder Setup
        </h3>
        
        <p style={{ fontSize: '16px', color: '#666', marginBottom: '25px' }}>
          Checking for required class folders in: <strong>{usbPath}</strong>
        </p>

        {loading ? (
          <div className="status status-info">
            🔍 Checking folders...
          </div>
        ) : (
          <div>
            <div style={{ marginBottom: '25px' }}>
              {Object.entries(folderStatus).map(([folder, exists]) => (
                <div key={folder} style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '12px',
                  borderRadius: '8px',
                  backgroundColor: exists ? '#e8f5e8' : '#fff3e0',
                  marginBottom: '8px',
                  border: `2px solid ${exists ? '#4caf50' : '#ff9800'}`
                }}>
                  <div style={{ fontSize: '24px', marginRight: '15px' }}>
                    {exists ? '✅' : '❌'}
                  </div>
                  <div>
                    <div style={{ fontWeight: '600', fontSize: '16px' }}>
                      📁 {folder}
                    </div>
                    <div style={{ fontSize: '14px', color: '#666' }}>
                      {exists ? 'Folder exists' : 'Folder missing - will be created'}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {allFoldersExist ? (
              <div className="status status-success" style={{ marginBottom: '20px' }}>
                ✅ All required folders exist! You can proceed with copying.
              </div>
            ) : (
              <div className="status status-warning" style={{ marginBottom: '20px' }}>
                ⚠️ Missing {missingFolders.length} folder(s). They will be created automatically.
              </div>
            )}
          </div>
        )}

        <div style={{
          display: 'flex',
          gap: '15px',
          justifyContent: 'flex-end',
          marginTop: '25px'
        }}>
          <button 
            className="btn btn-outline"
            onClick={onClose}
            disabled={creating}
          >
            ❌ Cancel
          </button>
          
          {!allFoldersExist && (
            <button 
              className="btn btn-primary"
              onClick={createMissingFolders}
              disabled={creating || loading}
            >
              {creating ? '📁 Creating...' : `📁 Create Missing Folders`}
            </button>
          )}
          
          {allFoldersExist && (
            <button 
              className="btn btn-primary"
              onClick={onComplete}
            >
              ✅ Continue to Copy
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default FolderSetupModal;