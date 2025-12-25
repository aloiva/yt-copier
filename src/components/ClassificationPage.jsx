import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileClassifier } from '../services/fileClassifier';
import FolderSetupModal from './FolderSetupModal';

const ClassificationPage = ({ appState, updateAppState, openCategoryManager }) => {
  const [classifiedFiles, setClassifiedFiles] = useState([]);
  const [selectedFiles, setSelectedFiles] = useState(new Set());
  const [bulkClassification, setBulkClassification] = useState('');
  const [summary, setSummary] = useState({});
  const [showFolderSetup, setShowFolderSetup] = useState(false);
  const navigate = useNavigate();

  // Get available categories from custom categories
  const getAvailableCategories = () => {
    const categories = appState.categories || [];
    return FileClassifier.getCategoryOptions(categories);
  };

  useEffect(() => {
    // Classify files when component mounts
    const classified = FileClassifier.classifyFiles(appState.videoFiles, appState.categories || []);
    setClassifiedFiles(classified);
    setSummary(FileClassifier.getClassificationSummary(classified, appState.categories || []));
    
    // Select all files by default
    const allIds = new Set(classified.map(file => file.id));
    setSelectedFiles(allIds);
  }, [appState.videoFiles, appState.categories]);

  const handleFileSelection = (fileId) => {
    const newSelected = new Set(selectedFiles);
    if (newSelected.has(fileId)) {
      newSelected.delete(fileId);
    } else {
      newSelected.add(fileId);
    }
    setSelectedFiles(newSelected);
  };

  const handleSelectAll = () => {
    if (selectedFiles.size === classifiedFiles.length) {
      // Deselect all
      setSelectedFiles(new Set());
    } else {
      // Select all
      const allIds = new Set(classifiedFiles.map(file => file.id));
      setSelectedFiles(allIds);
    }
  };

  const handleSingleClassification = (fileId, newClassification) => {
    const classOption = getAvailableCategories().find(opt => opt.value === newClassification);
    
    setClassifiedFiles(prev => prev.map(file => {
      if (file.id === fileId) {
        return {
          ...file,
          classification: newClassification,
          folder: classOption?.folder || 'Other',
          method: 'manual'
        };
      }
      return file;
    }));
  };

  const applyBulkClassification = () => {
    if (!bulkClassification || selectedFiles.size === 0) return;
    
    const classOption = getAvailableCategories().find(opt => opt.value === bulkClassification);
    
    setClassifiedFiles(prev => prev.map(file => {
      if (selectedFiles.has(file.id)) {
        return {
          ...file,
          classification: bulkClassification,
          folder: classOption?.folder || 'Other',
          method: 'manual'
        };
      }
      return file;
    }));
    
    // Clear selections and bulk choice
    setSelectedFiles(new Set());
    setBulkClassification('');
  };

  const proceedToCopy = () => {
    // Only include selected files for copying
    const selectedFilesForCopy = classifiedFiles.filter(file => selectedFiles.has(file.id));
    
    if (selectedFilesForCopy.length === 0) {
      alert('Please select at least one file to copy.');
      return;
    }
    
    // Show folder setup modal first
    setShowFolderSetup(true);
  };

  const handleFolderSetupComplete = () => {
    setShowFolderSetup(false);
    // Only pass selected files to the progress page
    const selectedFilesForCopy = classifiedFiles.filter(file => selectedFiles.has(file.id));
    updateAppState({ classifiedFiles: selectedFilesForCopy });
    navigate('/progress');
  };

  const goBack = () => {
    navigate('/');
  };

  useEffect(() => {
    // Update summary when classifications change
    setSummary(FileClassifier.getClassificationSummary(classifiedFiles, appState.categories || []));
  }, [classifiedFiles, appState.categories]);

  const getConfidenceColor = (confidence, method) => {
    if (method === 'manual') return '#4CAF50';
    if (confidence === 'high') return '#2196F3';
    if (confidence === 'medium') return '#FF9800';
    return '#9E9E9E';
  };

  const getConfidenceText = (confidence, method) => {
    if (method === 'manual') return '👤 Manual';
    if (confidence === 'high') return '🎯 Auto (High)';
    if (confidence === 'medium') return '🤔 Auto (Medium)';
    return '❓ Unclassified';
  };

  return (
    <div>
      <div className="card">
        <h2 className="card-title">📋 Step 2: Review & Classify Videos</h2>
        
        {/* Summary */}
        <div style={{ 
          background: '#f8f9fa', 
          padding: '20px', 
          borderRadius: '8px', 
          marginBottom: '25px'
        }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '15px',
            marginBottom: '15px'
          }}>
            <div className="status status-info">
              📚 Class 7: <strong>{summary.class7 || 0}</strong>
            </div>
            <div className="status status-info">
              📚 Class 8: <strong>{summary.class8 || 0}</strong>
            </div>
            <div className="status status-info">
              📚 Class 9: <strong>{summary.class9 || 0}</strong>
            </div>
            <div className="status status-warning">
              ❓ Unclassified: <strong>{summary.unclassified || 0}</strong>
            </div>
          </div>
          
          {/* Selection Summary */}
          <div style={{ 
            borderTop: '1px solid #dee2e6', 
            paddingTop: '15px',
            display: 'flex',
            alignItems: 'center',
            gap: '15px'
          }}>
            <div className="status status-success">
              ✅ Selected: <strong>{selectedFiles.size}</strong> of <strong>{classifiedFiles.length}</strong> files
            </div>
            <button 
              className="btn btn-outline"
              onClick={handleSelectAll}
              style={{ padding: '8px 16px', fontSize: '14px' }}
            >
              {selectedFiles.size === classifiedFiles.length ? '☐ Deselect All' : '☑️ Select All'}
            </button>
          </div>
        </div>

        {/* Auto-delete setting */}
        <div style={{
          background: '#fff3e0',
          padding: '20px',
          borderRadius: '8px',
          marginBottom: '25px',
          border: '2px solid #ff9800'
        }}>
          <h3 style={{ margin: '0 0 15px 0', color: '#f57c00', fontSize: '18px' }}>
            🗑️ File Management Option
          </h3>
          <label style={{ 
            display: 'flex', 
            alignItems: 'center', 
            fontSize: '16px',
            cursor: 'pointer',
            fontWeight: '600'
          }}>
            <input
              type="checkbox"
              checked={appState.autoDelete}
              onChange={(e) => updateAppState({ autoDelete: e.target.checked })}
              style={{ marginRight: '12px', transform: 'scale(1.5)' }}
            />
            <span>
              🚮 Auto-delete original files after successful copy
              <div style={{ 
                fontSize: '14px', 
                fontWeight: 'normal', 
                color: '#666', 
                marginTop: '5px',
                marginLeft: '24px'
              }}>
                ⚠️ <strong>Warning:</strong> Original files will be permanently deleted from your phone after copying. 
                Only enable this if you're sure you want to move (not copy) the files.
              </div>
            </span>
          </label>
        </div>

        {/* Category Management */}
        <div style={{ marginBottom: '25px', textAlign: 'center' }}>
          <button 
            className="btn btn-outline" 
            onClick={openCategoryManager}
            style={{ marginRight: '10px' }}
          >
            🏷️ Manage Categories
          </button>
          <span style={{ fontSize: '14px', color: '#666' }}>
            Add custom categories or modify existing ones
          </span>
        </div>

        {/* Bulk actions */}
        {selectedFiles.size > 0 && (
          <div style={{
            background: '#e3f2fd',
            padding: '20px',
            borderRadius: '8px',
            marginBottom: '25px'
          }}>
            <h3 style={{ margin: '0 0 15px 0', color: '#1976d2' }}>
              📦 Bulk Action: {selectedFiles.size} file(s) selected
            </h3>
            <div style={{ display: 'flex', gap: '15px', alignItems: 'center', flexWrap: 'wrap' }}>
              <select 
                value={bulkClassification}
                onChange={(e) => setBulkClassification(e.target.value)}
                style={{ padding: '10px', fontSize: '16px' }}
              >
                <option value="">-- Choose Classification --</option>
                {getAvailableCategories().map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label} {option.isCustom ? '(Custom)' : ''}
                  </option>
                ))}
              </select>
              <button 
                className="btn btn-primary"
                onClick={applyBulkClassification}
                disabled={!bulkClassification}
              >
                📝 Apply to Selected
              </button>
              <button 
                className="btn btn-outline"
                onClick={() => setSelectedFiles(new Set())}
              >
                ❌ Clear Selection
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Files table */}
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th style={{ width: '50px' }}>
                <input
                  type="checkbox"
                  checked={selectedFiles.size === classifiedFiles.length && classifiedFiles.length > 0}
                  onChange={handleSelectAll}
                />
              </th>
              <th>📁 Video File</th>
              <th>🎯 Auto-Detection</th>
              <th>📂 Destination Folder</th>
              <th>⚙️ Override</th>
            </tr>
          </thead>
          <tbody>
            {classifiedFiles.map((file) => (
              <tr 
                key={file.id}
                className={selectedFiles.has(file.id) ? 'selected' : ''}
              >
                <td>
                  <input
                    type="checkbox"
                    checked={selectedFiles.has(file.id)}
                    onChange={() => handleFileSelection(file.id)}
                  />
                </td>
                <td>
                  <div style={{ fontWeight: '600', marginBottom: '5px' }}>
                    {file.name}
                  </div>
                  <div style={{ fontSize: '14px', color: '#666' }}>
                    {(file.size / (1024 * 1024)).toFixed(1)} MB
                  </div>
                </td>
                <td>
                  <div 
                    className="status"
                    style={{ 
                      background: getConfidenceColor(file.confidence, file.method) + '20',
                      color: getConfidenceColor(file.confidence, file.method),
                      border: `1px solid ${getConfidenceColor(file.confidence, file.method)}40`
                    }}
                  >
                    {getConfidenceText(file.confidence, file.method)}
                  </div>
                </td>
                <td>
                  <strong style={{ fontSize: '16px' }}>
                    📁 {file.folder}
                  </strong>
                </td>
                <td>
                  <select
                    value={file.classification}
                    onChange={(e) => handleSingleClassification(file.id, e.target.value)}
                    style={{ minWidth: '180px' }}
                  >
                    <option value="unclassified">❓ Unclassified</option>
                    {getAvailableCategories().map(option => (
                      <option key={option.value} value={option.value}>
                        {option.label} {option.isCustom ? '(Custom)' : ''}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="nav-buttons">
        <button 
          className="btn btn-outline"
          onClick={goBack}
        >
          ⬅️ Back to Folder Selection
        </button>
        
        <button 
          className={`btn ${selectedFiles.size > 0 ? 'btn-primary' : 'btn-disabled'}`}
          onClick={proceedToCopy}
          disabled={selectedFiles.size === 0}
          style={{ fontSize: '20px', padding: '20px 40px' }}
        >
          🚀 Start Copying ({selectedFiles.size} of {classifiedFiles.length} files selected)
        </button>
      </div>

      <FolderSetupModal 
        usbPath={appState.usbFolderPath}
        categories={appState.categories}
        classifiedFiles={classifiedFiles}
        isOpen={showFolderSetup}
        onClose={() => setShowFolderSetup(false)}
        onComplete={handleFolderSetupComplete}
      />
    </div>
  );
};

export default ClassificationPage;