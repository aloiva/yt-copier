import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const FolderSelectionPage = ({ appState, updateAppState, openCategoryManager }) => {
  const [loading, setLoading] = useState(false);
  const [usbDrives, setUsbDrives] = useState([]);
  const [selectedUSB, setSelectedUSB] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    // Detect USB drives on component mount
    detectUSBDrives();
  }, []);

  const detectUSBDrives = async () => {
    try {
      const drives = await window.electronAPI.getUSBDrives();
      setUsbDrives(drives);
      if (drives.length === 1) {
        // Auto-select if only one USB drive
        setSelectedUSB(drives[0]);
        updateAppState({ usbFolderPath: drives[0] });
      }
    } catch (error) {
      console.error('Error detecting USB drives:', error);
    }
  };

  const selectPhoneFolder = async () => {
    try {
      setLoading(true);
      const folderPath = await window.electronAPI.selectFolder();
      
      if (folderPath) {
        console.log('Selected phone folder:', folderPath);
        updateAppState({ phoneFolderPath: folderPath });
        
        // Get video files from selected folder
        const videoFiles = await window.electronAPI.getVideoFiles(folderPath);
        updateAppState({ videoFiles });
      }
    } catch (error) {
      console.error('Error selecting phone folder:', error);
      alert('Error selecting folder. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const selectUSBFolder = async () => {
    try {
      const folderPath = await window.electronAPI.selectFolder();
      if (folderPath) {
        console.log('Selected USB folder:', folderPath);
        setSelectedUSB('custom');
        updateAppState({ usbFolderPath: folderPath });
      }
    } catch (error) {
      console.error('Error selecting USB folder:', error);
      alert('Error selecting USB folder. Please try again.');
    }
  };

  const handleUSBSelection = (drive) => {
    setSelectedUSB(drive);
    updateAppState({ usbFolderPath: drive });
  };

  const canProceed = appState.phoneFolderPath && appState.usbFolderPath && appState.videoFiles.length > 0;

  const proceedToClassification = () => {
    if (canProceed) {
      navigate('/classify');
    }
  };

  return (
    <div>
      <div className="card">
        <h2 className="card-title">📱 Step 1: Select Phone Folder</h2>
        
        <div className="form-group">
          <label className="form-label">Choose the folder containing your videos:</label>
          <div style={{ display: 'flex', gap: '15px', alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}>
              <div className={`path-display ${!appState.phoneFolderPath ? 'empty' : ''}`}>
                {appState.phoneFolderPath || 'No folder selected'}
              </div>
            </div>
            <button 
              className="btn btn-secondary" 
              onClick={selectPhoneFolder}
              disabled={loading}
            >
              {loading ? '📂 Scanning...' : '📂 Browse Folder'}
            </button>
          </div>
        </div>

        {appState.videoFiles.length > 0 && (
          <div className="status status-success">
            ✅ Found {appState.videoFiles.length} video file(s) in selected folder
          </div>
        )}

        {appState.phoneFolderPath && appState.videoFiles.length === 0 && (
          <div className="status status-warning">
            ⚠️ No video files found in the selected folder
          </div>
        )}
      </div>

      <div className="card">
        <h2 className="card-title">💾 Step 2: Select USB Drive</h2>
        
        <div className="form-group">
          <label className="form-label">Choose your USB drive destination:</label>
          
          {usbDrives.length > 0 ? (
            <div>
              <p style={{ marginBottom: '15px', color: '#666' }}>
                Detected USB drives (click to select):
              </p>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '20px' }}>
                {usbDrives.map((drive) => (
                  <button
                    key={drive}
                    className={`btn ${selectedUSB === drive ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => handleUSBSelection(drive)}
                    style={{ minWidth: '120px' }}
                  >
                    💾 {drive}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="status status-info" style={{ marginBottom: '20px' }}>
              ℹ️ No USB drives detected automatically
            </div>
          )}

          <div style={{ display: 'flex', gap: '15px', alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}>
              <div className={`path-display ${!appState.usbFolderPath ? 'empty' : ''}`}>
                {appState.usbFolderPath || 'No USB folder selected'}
              </div>
            </div>
            <button 
              className="btn btn-outline" 
              onClick={selectUSBFolder}
            >
              📁 Browse Custom Folder
            </button>
          </div>
        </div>

        <div style={{ marginTop: '20px' }}>
          <button 
            className="btn btn-secondary" 
            onClick={detectUSBDrives}
            style={{ marginRight: '10px' }}
          >
            🔄 Refresh USB Drives
          </button>
          
          <button 
            className="btn btn-outline" 
            onClick={openCategoryManager}
            style={{ marginRight: '10px' }}
          >
            🏷️ Manage Categories
          </button>
        </div>
      </div>

      <div className="nav-buttons">
        <div></div> {/* Empty div for spacing */}
        
        <button 
          className="btn btn-primary"
          onClick={proceedToClassification}
          disabled={!canProceed}
          style={{ fontSize: '20px', padding: '20px 40px' }}
        >
          {canProceed 
            ? `▶️ Next: Classify ${appState.videoFiles.length} Videos`
            : '⏸️ Select Both Folders to Continue'
          }
        </button>
      </div>
    </div>
  );
};

export default FolderSelectionPage;