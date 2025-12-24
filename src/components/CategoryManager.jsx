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
    setNewCategoryName('');
    setNewCategoryFolderName('');
    setNewCategoryKeywords('');
    setSelectedParentId(null);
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
            <h3>Add New Category</h3>
            <div className="form-row">
              <div className="form-group">
                <label>Category Name (Display Name):</label>
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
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
              <button onClick={addCategory} className="btn btn-primary">
                ➕ Add Category
              </button>
            </div>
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