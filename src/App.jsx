import React, { useState } from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import FolderSelectionPage from './components/FolderSelectionPage';
import ClassificationPage from './components/ClassificationPage';
import ProgressPage from './components/ProgressPage';
import CategoryManager from './components/CategoryManager';
import './styles/index.css';

function App() {
  // Default categories for videos (same as CategoryManager)
  const defaultCategories = [
    { id: 'class-7', name: 'Class 7', parentId: null, folderName: 'Class 7', keywords: ['class 7', 'grade 7', 'std 7', '7th', 'vii', 'seven'] },
    { id: 'class-8', name: 'Class 8', parentId: null, folderName: 'Class 8', keywords: ['class 8', 'grade 8', 'std 8', '8th', 'viii', 'eight'] },
    { id: 'class-9', name: 'Class 9', parentId: null, folderName: 'Class 9', keywords: ['class 9', 'grade 9', 'std 9', '9th', 'ix', 'nine'] },
    { id: 'gym-videos', name: 'Gym Videos', parentId: null, folderName: 'gym workout', keywords: ['gym', 'workout', 'fitness', 'exercise'] },
  ];

  const [appState, setAppState] = useState({
    phoneFolderPath: '',
    usbFolderPath: '',
    videoFiles: [],
    classifiedFiles: [],
    autoDelete: false, // New setting for auto-delete
    categories: defaultCategories, // Initialize with default categories
    copyProgress: {
      currentFile: '',
      completed: 0,
      total: 0,
      currentRetries: 0
    }
  });

  const [showCategoryManager, setShowCategoryManager] = useState(false);

  const updateAppState = (updates) => {
    setAppState(prev => ({
      ...prev,
      ...updates
    }));
  };

  const handleCategoriesChange = (newCategories) => {
    updateAppState({ categories: newCategories });
  };

  const resetToDefaultCategories = () => {
    updateAppState({ categories: defaultCategories });
  };

  const openCategoryManager = () => {
    setShowCategoryManager(true);
  };

  const closeCategoryManager = () => {
    setShowCategoryManager(false);
  };

  return (
    <>
      <div className="app">
        <header className="app-header">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '15px' }}>
            <img 
              src="logo.png" 
              alt="YT-Copier Logo" 
              style={{ 
                width: '48px', 
                height: '48px', 
                borderRadius: '8px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.2)' 
              }} 
            />
            <div>
              <h1 className="app-title">📱➡️💾 YT-Copier</h1>
              <p className="app-subtitle">Copy and organize your videos easily</p>
            </div>
          </div>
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
                    openCategoryManager={openCategoryManager}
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
                      openCategoryManager={openCategoryManager}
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
      
      {/* Category Manager Modal */}
      {showCategoryManager && (
        <CategoryManager
          categories={appState.categories}
          onCategoriesChange={handleCategoriesChange}
          onClose={closeCategoryManager}
          onResetToDefaults={resetToDefaultCategories}
          usbPath={appState.usbFolderPath}
        />
      )}
    </>
  );
}

export default App;