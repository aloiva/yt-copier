import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import FolderSelectionPage from './components/FolderSelectionPage';
import ClassificationPage from './components/ClassificationPage';
import ProgressPage from './components/ProgressPage';
import './styles/index.css';

function App() {
  const [appState, setAppState] = useState({
    phoneFolderPath: '',
    usbFolderPath: '',
    videoFiles: [],
    classifiedFiles: [],
    autoDelete: false, // New setting for auto-delete
    copyProgress: {
      currentFile: '',
      completed: 0,
      total: 0,
      currentRetries: 0
    }
  });

  const updateAppState = (updates) => {
    setAppState(prev => ({
      ...prev,
      ...updates
    }));
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">📱➡️💾 YT-Copier</h1>
        <p className="app-subtitle">Copy and organize your educational videos easily</p>
      </header>
      
      <main className="app-content">
        <Router>
          <Routes>
            <Route 
              path="/" 
              element={
                <FolderSelectionPage 
                  appState={appState} 
                  updateAppState={updateAppState} 
                />
              } 
            />
            <Route 
              path="/classify" 
              element={
                appState.phoneFolderPath && appState.usbFolderPath ? (
                  <ClassificationPage 
                    appState={appState} 
                    updateAppState={updateAppState} 
                  />
                ) : (
                  <Navigate to="/" replace />
                )
              } 
            />
            <Route 
              path="/progress" 
              element={
                appState.classifiedFiles.length > 0 ? (
                  <ProgressPage 
                    appState={appState} 
                    updateAppState={updateAppState} 
                  />
                ) : (
                  <Navigate to="/" replace />
                )
              } 
            />
          </Routes>
        </Router>
      </main>
    </div>
  );
}

export default App;