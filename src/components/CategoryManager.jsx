import React, { useState, useEffect } from 'react';

const CategoryManager = ({ categories, onCategoriesChange, onClose }) => {
  const [localCategories, setLocalCategories] = useState(categories || []);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [selectedParentId, setSelectedParentId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');

  // Default categories for educational videos
  const defaultCategories = [
    { id: 'class-7', name: 'Class 7', parentId: null, folderName: 'Class 7' },
    { id: 'class-8', name: 'Class 8', parentId: null, folderName: 'Class 8' },
    { id: 'class-9', name: 'Class 9', parentId: null, folderName: 'Class 9' },
    { id: 'gym-videos', name: 'Gym Videos', parentId: null, folderName: 'Gym Videos' },
  ];

  useEffect(() => {
    if (!categories || categories.length === 0) {
      setLocalCategories(defaultCategories);
    }
  }, []);

  const generateId = (name) => {
    return name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
  };

  const addCategory = () => {
    if (!newCategoryName.trim()) return;

    const newCategory = {
      id: generateId(newCategoryName),
      name: newCategoryName.trim(),
      parentId: selectedParentId,
      folderName: newCategoryName.trim()
    };

    setLocalCategories([...localCategories, newCategory]);
    setNewCategoryName('');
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
    setEditingName(category.folderName);
  };

  const saveEdit = () => {
    if (!editingName.trim()) return;
    
    setLocalCategories(localCategories.map(cat =>
      cat.id === editingId
        ? { ...cat, folderName: editingName.trim(), name: editingName.trim() }
        : cat
    ));
    setEditingId(null);
    setEditingName('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingName('');
  };

  const saveCategories = () => {
    onCategoriesChange(localCategories);
    onClose();
  };

  const resetToDefaults = () => {
    setLocalCategories(defaultCategories);
  };

  // Helper function to get root categories
  const getRootCategories = () => localCategories.filter(cat => !cat.parentId);

  // Helper function to get children of a category
  const getChildren = (parentId) => localCategories.filter(cat => cat.parentId === parentId);

  // Helper function to get full folder path
  const getFullPath = (category) => {
    if (!category.parentId) return category.folderName;
    
    const parent = localCategories.find(cat => cat.id === category.parentId);
    if (!parent) return category.folderName;
    
    return `${getFullPath(parent)}/${category.folderName}`;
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
                <input
                  type="text"
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && saveEdit()}
                  className="edit-input"
                  autoFocus
                />
                <button onClick={saveEdit} className="btn-small btn-success">✓</button>
                <button onClick={cancelEdit} className="btn-small btn-danger">✗</button>
              </div>
            ) : (
              <>
                <div className="category-details">
                  <div className="category-name">{category.name}</div>
                  <div className="category-path">{getFullPath(category)}</div>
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
                <label>Category Name:</label>
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="e.g., Chapter 1, Gym Videos, etc."
                  className="form-input"
                  onKeyPress={(e) => e.key === 'Enter' && addCategory()}
                />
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
                      {getFullPath(cat)}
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