import React, { useState, useEffect } from 'react';

const CategoryManager = ({ categories, onCategoriesChange, onClose, onResetToDefaults, usbPath }) => {
  const [localCategories, setLocalCategories] = useState(categories || []);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryFolderName, setNewCategoryFolderName] = useState('');
  const [newCategoryKeywords, setNewCategoryKeywords] = useState('');
  const [selectedParentId, setSelectedParentId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [editingFolderName, setEditingFolderName] = useState('');
  const [editingKeywords, setEditingKeywords] = useState('');
  const [showTemplates, setShowTemplates] = useState(false);
  const [keywordSuggestions, setKeywordSuggestions] = useState([]);

  // Category templates for common use cases
  const categoryTemplates = [
    {
      name: 'Academic - Science',
      folderName: 'Science',
      keywords: ['science', 'physics', 'chemistry', 'biology', 'experiment', 'lab'],
      description: 'For science-related educational content'
    },
    {
      name: 'Academic - Mathematics', 
      folderName: 'Math',
      keywords: ['math', 'mathematics', 'algebra', 'geometry', 'calculus', 'equation'],
      description: 'For mathematics tutorials and lessons'
    },
    {
      name: 'Academic - History',
      folderName: 'History', 
      keywords: ['history', 'historical', 'ancient', 'war', 'civilization', 'timeline'],
      description: 'For history lessons and documentaries'
    },
    {
      name: 'Academic - Language Arts',
      folderName: 'English',
      keywords: ['english', 'literature', 'grammar', 'writing', 'reading', 'essay'],
      description: 'For language and literature content'
    },
    {
      name: 'Fitness & Health',
      folderName: 'Fitness',
      keywords: ['gym', 'workout', 'fitness', 'exercise', 'health', 'training'],
      description: 'For fitness and health-related videos'
    },
    {
      name: 'Entertainment',
      folderName: 'Entertainment',
      keywords: ['entertainment', 'fun', 'comedy', 'music', 'dance', 'movie'],
      description: 'For entertainment and leisure content'
    }
  ];

  // Smart keyword suggestions based on category name
  const generateKeywordSuggestions = (categoryName) => {
    const name = categoryName.toLowerCase();
    const suggestions = new Set();
    
    // Extract words from category name
    const words = name.split(/\s+/);
    words.forEach(word => {
      if (word.length > 2) {
        suggestions.add(word);
        // Add common variations
        suggestions.add(word + 's'); // plural
        if (word.endsWith('y')) {
          suggestions.add(word.slice(0, -1) + 'ies'); // y to ies
        }
      }
    });
    
    // Add contextual suggestions
    if (name.includes('class') || name.includes('grade')) {
      const classMatch = name.match(/(\d+)/);
      if (classMatch) {
        const num = classMatch[1];
        suggestions.add(`class ${num}`);
        suggestions.add(`grade ${num}`);
        suggestions.add(`std ${num}`);
        suggestions.add(`${num}th`);
      }
    }
    
    if (name.includes('science')) {
      ['physics', 'chemistry', 'biology', 'experiment', 'lab'].forEach(s => suggestions.add(s));
    }
    
    if (name.includes('math')) {
      ['algebra', 'geometry', 'calculus', 'equation', 'mathematics'].forEach(s => suggestions.add(s));
    }
    
    if (name.includes('gym') || name.includes('fitness')) {
      ['workout', 'exercise', 'training', 'health', 'muscle'].forEach(s => suggestions.add(s));
    }
    
    return Array.from(suggestions).filter(s => s.length > 1);
  };

  useEffect(() => {
    setLocalCategories(categories || []);
  }, [categories]);

  const generateId = (name) => {
    return name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
  };

  const addCategory = () => {
    if (!newCategoryName.trim()) return;

    const keywords = newCategoryKeywords.split(',').map(k => k.trim()).filter(k => k.length > 0);
    const folderName = newCategoryFolderName.trim() || newCategoryName.trim(); // Use folder name or default to category name

    const newCategory = {
      id: generateId(newCategoryName),
      name: newCategoryName.trim(),
      parentId: selectedParentId,
      folderName: folderName,
      keywords: keywords
    };

    setLocalCategories([...localCategories, newCategory]);
    clearForm();
  };
  
  const addFromTemplate = (template) => {
    const newCategory = {
      id: generateId(template.name),
      name: template.name,
      parentId: selectedParentId,
      folderName: template.folderName,
      keywords: [...template.keywords]
    };
    
    setLocalCategories([...localCategories, newCategory]);
    setShowTemplates(false);
  };
  
  const clearForm = () => {
    setNewCategoryName('');
    setNewCategoryFolderName('');
    setNewCategoryKeywords('');
    setSelectedParentId(null);
    setKeywordSuggestions([]);
  };
  
  const handleNameChange = (name) => {
    setNewCategoryName(name);
    if (name.trim()) {
      setKeywordSuggestions(generateKeywordSuggestions(name));
    } else {
      setKeywordSuggestions([]);
    }
  };
  
  const addSuggestedKeyword = (keyword) => {
    const currentKeywords = newCategoryKeywords.split(',').map(k => k.trim()).filter(k => k.length > 0);
    if (!currentKeywords.includes(keyword)) {
      const newKeywords = [...currentKeywords, keyword].join(', ');
      setNewCategoryKeywords(newKeywords);
    }
  };

  const deleteCategory = (categoryId) => {
    // Also delete all subcategories
    const toDelete = new Set([categoryId]);
    const findChildren = (parentId) => {
      localCategories.forEach(cat => {
        if (cat.parentId === parentId) {
          toDelete.add(cat.id);
          findChildren(cat.id);
        }
      });
    };
    findChildren(categoryId);

    setLocalCategories(localCategories.filter(cat => !toDelete.has(cat.id)));
  };

  const startEdit = (category) => {
    setEditingId(category.id);
    setEditingName(category.name); // Edit the category name
    setEditingFolderName(category.folderName); // Edit the folder name separately
    setEditingKeywords(category.keywords ? category.keywords.join(', ') : '');
  };

  const saveEdit = () => {
    if (!editingName.trim()) return;
    
    const keywords = editingKeywords.split(',').map(k => k.trim()).filter(k => k.length > 0);
    const folderName = editingFolderName.trim() || editingName.trim(); // Use folder name or default to category name
    
    setLocalCategories(localCategories.map(cat =>
      cat.id === editingId
        ? { ...cat, name: editingName.trim(), folderName: folderName, keywords: keywords }
        : cat
    ));
    setEditingId(null);
    setEditingName('');
    setEditingFolderName('');
    setEditingKeywords('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingName('');
    setEditingFolderName('');
    setEditingKeywords('');
  };

  const saveCategories = () => {
    onCategoriesChange(localCategories);
    onClose();
  };

  const resetToDefaults = () => {
    if (onResetToDefaults) {
      onResetToDefaults();
    }
  };

  // Helper function to get root categories
  const getRootCategories = () => localCategories.filter(cat => !cat.parentId);

  // Helper function to get children of a category
  const getChildren = (parentId) => localCategories.filter(cat => cat.parentId === parentId);

  // Helper function to get full folder path including USB drive
  const getFullPath = (category, includeUsbPath = true) => {
    let relativePath = '';
    
    // Build the folder hierarchy
    if (!category.parentId) {
      relativePath = category.folderName || category.name;
    } else {
      const parent = localCategories.find(cat => cat.id === category.parentId);
      if (parent) {
        relativePath = `${getFullPath(parent, false)}/${category.folderName || category.name}`;
      } else {
        relativePath = category.folderName || category.name;
      }
    }
    
    // Include USB path if available and requested
    if (includeUsbPath && usbPath) {
      return `${usbPath}\\${relativePath}`;
    }
    
    return relativePath;
  };

  // Recursive component to render category tree
  const CategoryItem = ({ category, level = 0 }) => {
    const children = getChildren(category.id);
    const indent = level * 20;

    return (
      <div key={category.id}>
        <div className="category-item" style={{ marginLeft: `${indent}px` }}>
          <div className="category-info">
            <span className="category-icon">
              {children.length > 0 ? '📁' : '📄'}
            </span>
            {editingId === category.id ? (
              <div className="edit-mode">
                <div className="edit-fields">
                  <input
                    type="text"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && saveEdit()}
                    className="edit-input"
                    placeholder="Category name (display name)"
                    autoFocus
                  />
                  <input
                    type="text"
                    value={editingFolderName}
                    onChange={(e) => setEditingFolderName(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && saveEdit()}
                    className="edit-input"
                    placeholder="Folder name (directory name)"
                  />
                  <input
                    type="text"
                    value={editingKeywords}
                    onChange={(e) => setEditingKeywords(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && saveEdit()}
                    className="edit-input"
                    placeholder="Keywords (comma-separated)"
                  />
                </div>
                <div className="edit-actions">
                  <button onClick={saveEdit} className="btn-small btn-success">✓</button>
                  <button onClick={cancelEdit} className="btn-small btn-danger">✗</button>
                </div>
              </div>
            ) : (
              <>
                <div className="category-details">
                  <div className="category-name">
                    <strong>{category.name}</strong>
                    <span className="category-label"> (Display Name)</span>
                  </div>
                  <div className="category-folder">
                    <span className="folder-label">Folder:</span> 
                    <code className="folder-name">{category.folderName || category.name}</code>
                  </div>
                  <div className="category-path">
                    <span className="path-label">Full Path:</span> 
                    <small className="full-path">{getFullPath(category)}</small>
                  </div>
                  {category.keywords && category.keywords.length > 0 && (
                    <div className="category-keywords">
                      <small><strong>Keywords:</strong> {category.keywords.join(', ')}</small>
                    </div>
                  )}
                </div>
                <div className="category-actions">
                  <button
                    onClick={() => startEdit(category)}
                    className="btn-small btn-outline"
                    title="Edit folder name"
                  >
                    ✏️
                  </button>
                  <button
                    onClick={() => deleteCategory(category.id)}
                    className="btn-small btn-danger"
                    title="Delete category"
                  >
                    🗑️
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
        {children.map(child => (
          <CategoryItem key={child.id} category={child} level={level + 1} />
        ))}
      </div>
    );
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content category-manager">
        <div className="modal-header">
          <h2>📁 Manage Categories</h2>
          <button onClick={onClose} className="close-btn">✕</button>
        </div>

        <div className="modal-body">
          {/* Add new category section */}
          <div className="add-category-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3>Add New Category</h3>
              <button 
                className="btn btn-outline"
                onClick={() => setShowTemplates(!showTemplates)}
                style={{ fontSize: '14px', padding: '8px 16px' }}
              >
                {showTemplates ? '📝 Custom Category' : '📋 Use Template'}
              </button>
            </div>
            
            {showTemplates ? (
              <div className="template-section">
                <h4 style={{ marginBottom: '15px', color: '#666' }}>Choose a Template:</h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '15px' }}>
                  {categoryTemplates.map((template, index) => (
                    <div 
                      key={index}
                      onClick={() => addFromTemplate(template)}
                      style={{
                        border: '2px solid #e9ecef',
                        borderRadius: '8px',
                        padding: '15px',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        backgroundColor: '#fff'
                      }}
                      onMouseEnter={(e) => {
                        e.target.style.borderColor = '#4CAF50';
                        e.target.style.backgroundColor = '#f8fff8';
                      }}
                      onMouseLeave={(e) => {
                        e.target.style.borderColor = '#e9ecef';
                        e.target.style.backgroundColor = '#fff';
                      }}
                    >
                      <div style={{ fontWeight: '600', marginBottom: '5px' }}>{template.name}</div>
                      <div style={{ fontSize: '12px', color: '#666', marginBottom: '10px' }}>{template.description}</div>
                      <div style={{ fontSize: '11px', color: '#888' }}>
                        Keywords: {template.keywords.join(', ')}
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: '15px', textAlign: 'center' }}>
                  <button 
                    className="btn btn-outline"
                    onClick={() => setShowTemplates(false)}
                  >
                    ← Back to Custom Category
                  </button>
                </div>
              </div>
            ) : (
              <div className="custom-category-form">
                <div className="form-row">
                  <div className="form-group">
                    <label>Category Name (Display Name):</label>
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => handleNameChange(e.target.value)}
                      placeholder="e.g., Gym Videos, Science Topics, etc."
                      className="form-input"
                      onKeyPress={(e) => e.key === 'Enter' && addCategory()}
                    />
                    <small className="help-text">This is how the category appears in the app</small>
                  </div>
                  <div className="form-group">
                    <label>Folder Name (Directory Name):</label>
                    <input
                      type="text"
                      value={newCategoryFolderName}
                      onChange={(e) => setNewCategoryFolderName(e.target.value)}
                      placeholder="e.g., Gym Videos, Science, etc. (leave empty to use category name)"
                      className="form-input"
                      onKeyPress={(e) => e.key === 'Enter' && addCategory()}
                    />
                    <small className="help-text">This will be the actual folder name on your USB drive</small>
                  </div>
                </div>
                
                <div className="form-group">
                  <label>Keywords (comma-separated):</label>
                  <input
                    type="text"
                    value={newCategoryKeywords}
                    onChange={(e) => setNewCategoryKeywords(e.target.value)}
                    placeholder="e.g., class 9, grade 9, ninth, 9th"
                    className="form-input"
                    onKeyPress={(e) => e.key === 'Enter' && addCategory()}
                  />
                  <small className="help-text">These keywords will be used to auto-classify files</small>
                  
                  {/* Smart keyword suggestions */}
                  {keywordSuggestions.length > 0 && (
                    <div style={{ marginTop: '10px' }}>
                      <small style={{ color: '#666', display: 'block', marginBottom: '5px' }}>💡 Suggested keywords:</small>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                        {keywordSuggestions.slice(0, 8).map((suggestion, index) => (
                          <button
                            key={index}
                            type="button"
                            onClick={() => addSuggestedKeyword(suggestion)}
                            style={{
                              padding: '4px 8px',
                              fontSize: '12px',
                              border: '1px solid #dee2e6',
                              borderRadius: '12px',
                              background: '#f8f9fa',
                              cursor: 'pointer',
                              transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => {
                              e.target.style.backgroundColor = '#e9ecef';
                            }}
                            onMouseLeave={(e) => {
                              e.target.style.backgroundColor = '#f8f9fa';
                            }}
                          >
                            + {suggestion}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                
                <div className="form-group">
                  <label>Parent Category (optional):</label>
                  <select
                    value={selectedParentId || ''}
                    onChange={(e) => setSelectedParentId(e.target.value || null)}
                    className="form-select"
                  >
                    <option value="">None (Root Category)</option>
                    {localCategories.map(cat => (
                      <option key={cat.id} value={cat.id}>
                        {getFullPath(cat, false)}
                      </option>
                    ))}
                  </select>
                </div>
                
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                  <button 
                    className="btn btn-outline"
                    onClick={clearForm}
                  >
                    🗑️ Clear Form
                  </button>
                  <button onClick={addCategory} className="btn btn-primary">
                    ➕ Add Category
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Categories list */}
          <div className="categories-section">
            <div className="section-header">
              <h3>Current Categories</h3>
              <button onClick={resetToDefaults} className="btn btn-outline">
                🔄 Reset to Defaults
              </button>
            </div>
            
            <div className="categories-list">
              {getRootCategories().map(category => (
                <CategoryItem key={category.id} category={category} />
              ))}
              
              {localCategories.length === 0 && (
                <div className="empty-state">
                  <p>No categories defined. Add some categories to organize your videos!</p>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button onClick={onClose} className="btn btn-outline">
            Cancel
          </button>
          <button onClick={saveCategories} className="btn btn-primary">
            💾 Save Categories
          </button>
        </div>
      </div>
    </div>
  );
};

export default CategoryManager;