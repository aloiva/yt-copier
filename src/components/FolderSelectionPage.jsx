import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const FolderSelectionPage = ({ appState, updateAppState, openCategoryManager }) => {
  const [loading, setLoading] = useState(false);
  const [usbDrives, setUsbDrives] = useState([]);
  const [mtpDevices, setMtpDevices] = useState([]);
  const [selectedUSB, setSelectedUSB] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    // Detect USB drives and MTP devices on component mount
    detectUSBDrives();
    detectMTPDevices();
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

  const detectMTPDevices = async () => {
    try {
      const devices = await window.electronAPI.getMTPDevices();
      setMtpDevices(devices);
    } catch (error) {
      console.error('Error detecting MTP devices:', error);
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

  const handleMTPSelection = async (device) => {
    const response = window.confirm(
      `📱 Detected: ${device.friendlyName}\n\n` +
      `MTP devices need special handling. Choose your preferred method:\n\n` +
      `✅ RECOMMENDED: Click OK to open This PC where you can:\n` +
      `   1. Find your device (${device.friendlyName})\n` +
      `   2. Navigate to Internal Storage > DCIM\n` +
      `   3. Copy the full path from address bar\n` +
      `   4. Come back and use "Manual Path Entry"\n\n` +
      `❌ Click Cancel to try the folder browser (may not work with MTP)`
    );
    
    if (response) {
      // Open This PC to help user navigate to MTP device
      await window.electronAPI.openSystemLocation('this-pc');
      
      // Show manual path entry option
      setShowManualPathEntry(true);
    } else {
      // Try the standard folder browser anyway
      await selectPhoneFolder();
    }
  };
  
  const [showManualPathEntry, setShowManualPathEntry] = useState(false);
  const [manualPath, setManualPath] = useState('');
  
  const handleManualPathEntry = async () => {
    if (!manualPath.trim()) {
      alert('Please enter a valid path');
      return;
    }
    
    try {
      setLoading(true);
      console.log('Manual path entry:', manualPath);
      updateAppState({ phoneFolderPath: manualPath });
      
      // Try to get video files from the manual path
      const videoFiles = await window.electronAPI.getVideoFiles(manualPath);
      updateAppState({ videoFiles });
      setShowManualPathEntry(false);
    } catch (error) {
      console.error('Error with manual path:', error);
      alert(`Error accessing path: ${error.message}\n\nMake sure the path is correct and accessible.`);
    } finally {
      setLoading(false);
    }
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
        <h2 className="card-title">📱 Step 1: Select Phone/Device (Source)</h2>
        
        {mtpDevices.length > 0 && (
          <div className="form-group" style={{ marginBottom: '20px' }}>
            <label className="form-label">Detected phones/devices (click for setup help):</label>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '15px' }}>
              {mtpDevices.map((device, index) => (
                <button
                  key={index}
                  className="btn btn-outline"
                  onClick={() => handleMTPSelection(device)}
                  style={{ minWidth: '200px' }}
                >
                  📱 {device.friendlyName}
                </button>
              ))}
            </div>
          </div>
        )}
        
        <div className="form-group">
          <label className="form-label">Or browse to your videos folder manually:</label>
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
          
          {/* Manual Path Entry for MTP devices */}
          <div style={{ marginTop: '15px' }}>
            <button 
              className="btn btn-outline"
              onClick={() => setShowManualPathEntry(!showManualPathEntry)}
              style={{ fontSize: '14px' }}
            >
              ✍️ Manual Path Entry (for MTP devices)
            </button>
          </div>
          
          {showManualPathEntry && (
            <div style={{ 
              marginTop: '15px', 
              padding: '15px', 
              backgroundColor: '#f8f9fa', 
              border: '1px solid #dee2e6', 
              borderRadius: '8px' 
            }}>
              <p style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#666' }}>
                💡 For MTP devices: Open This PC → Find your device → Navigate to Internal Storage/DCIM → Copy the full path from address bar
              </p>
              <div style={{ display: 'flex', gap: '10px' }}>
                <input
                  type="text"
                  value={manualPath}
                  onChange={(e) => setManualPath(e.target.value)}
                  placeholder="Example: \\\\Computer\\Your Phone\\Internal shared storage\\DCIM\\Camera"
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    border: '2px solid #ccc',
                    borderRadius: '6px',
                    fontSize: '14px'
                  }}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      handleManualPathEntry();
                    }
                  }}
                />
                <button 
                  className="btn btn-primary"
                  onClick={handleManualPathEntry}
                  disabled={loading || !manualPath.trim()}
                >
                  {loading ? '⏳' : '✅'} Set Path
                </button>
              </div>
            </div>
          )}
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
        <div style={{ marginTop: '20px' }}>
          <button 
            className="btn btn-secondary" 
            onClick={detectMTPDevices}
            style={{ marginRight: '10px' }}
          >
            🔄 Refresh Devices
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

      <div className="card">
        <h2 className="card-title">💾 Step 2: Select USB Drive (Destination)</h2>
        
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
                    onClick={() => {
                      setSelectedUSB(drive);
                      updateAppState({ usbFolderPath: drive });
                    }}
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