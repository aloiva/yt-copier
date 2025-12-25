import React, { useState, useEffect } from 'react';

const FolderSetupModal = ({ usbPath, categories, classifiedFiles, isOpen, onClose, onComplete }) => {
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
      // Get folder names from categories instead of hardcoded list
      const folderNames = getFolderNames();
      const status = await window.electronAPI.checkFoldersExist(usbPath, folderNames);
      setFolderStatus(status);
    } catch (error) {
      console.error('Error checking folders:', error);
    } finally {
      setLoading(false);
    }
  };

  const getFolderNames = () => {
    if (!categories || categories.length === 0) {
      return ['Other']; // Fallback folder
    }
    
    // Get unique folders that actually have classified files
    const foldersWithFiles = new Set();
    
    if (classifiedFiles && classifiedFiles.length > 0) {
      // Only check folders that have files assigned to them
      classifiedFiles.forEach(file => {
        if (file.folder && file.folder !== 'unclassified') {
          foldersWithFiles.add(file.folder);
        }
      });
      
      // If no files are classified or all are unclassified, add Other folder
      if (foldersWithFiles.size === 0) {
        foldersWithFiles.add('Other');
      }
    } else {
      // Fallback: check all category folders if no classified files provided
      const getFullPath = (category) => {
        if (!category.parentId) return category.folderName || category.name;
        
        const parent = categories.find(cat => cat.id === category.parentId);
        if (!parent) return category.folderName || category.name;
        
        return `${getFullPath(parent)}/${category.folderName || category.name}`;
      };
      
      categories.forEach(category => {
        foldersWithFiles.add(getFullPath(category));
      });
      foldersWithFiles.add('Other');
    }
    
    return Array.from(foldersWithFiles);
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
    <div className="modal-overlay">
      <div className="modal-content folder-setup-modal">
        <div className="modal-header">
          <h3>📁 USB Folder Setup</h3>
          <button onClick={onClose} className="close-btn">✕</button>
        </div>
        
        <div className="modal-body">
          <p style={{ fontSize: '16px', color: '#666', marginBottom: '25px' }}>
            Checking for required class folders in: <strong>{usbPath}</strong>
          </p>

          {loading ? (
            <div className="status status-info">
              🔍 Checking folders...
            </div>
          ) : (
            <div>
              <div className="folder-list" style={{ marginBottom: '25px' }}>
                {Object.entries(folderStatus).map(([folder, exists]) => (
                  <div key={folder} className={`folder-item ${exists ? 'exists' : 'missing'}`}>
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
        </div>

        <div className="modal-footer">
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