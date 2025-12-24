// File classification logic using custom categories
export class FileClassifier {
  static classifyFile(filename, categories) {
    if (!categories || categories.length === 0) {
      return {
        classification: 'unclassified',
        confidence: 'none',
        folder: 'Other',
        method: 'none'
      };
    }

    const cleanName = filename.toLowerCase();
    
    // Helper function to get full folder path for categories with parents
    const getFullPath = (category) => {
      if (!category.parentId) return category.folderName || category.name;
      
      const parent = categories.find(cat => cat.id === category.parentId);
      if (!parent) return category.folderName || category.name;
      
      return `${getFullPath(parent)}/${category.folderName || category.name}`;
    };
    
    // Try to match each category's keywords
    for (const category of categories) {
      if (!category.keywords || category.keywords.length === 0) continue;
      
      for (const keyword of category.keywords) {
        const keywordLower = keyword.toLowerCase().trim();
        if (keywordLower && cleanName.includes(keywordLower)) {
          return {
            classification: category.id,
            confidence: 'high',
            folder: getFullPath(category), // Use full path for nested categories
            method: 'keyword',
            categoryName: category.name
          };
        }
      }
    }
    
    // No classification found
    return {
      classification: 'unclassified',
      confidence: 'none',
      folder: 'Other',
      method: 'none'
    };
  }
  
  static classifyFiles(videoFiles, categories) {
    return videoFiles.map(file => {
      const classification = this.classifyFile(file.name, categories);
      return {
        ...file,
        ...classification,
        id: file.name + '_' + Date.now() + Math.random(), // Unique ID for React keys
        selected: false // For bulk selection
      };
    });
  }
  
  static getClassificationSummary(classifiedFiles, categories = []) {
    const summary = {
      unclassified: 0,
      total: classifiedFiles.length
    };
    
    // Initialize counters for all categories
    if (categories && categories.length > 0) {
      categories.forEach(category => {
        summary[category.id] = 0;
      });
    }
    
    // Count files in each category
    classifiedFiles.forEach(file => {
      if (summary.hasOwnProperty(file.classification)) {
        summary[file.classification]++;
      } else {
        summary.unclassified++;
      }
    });
    
    return summary;
  }

  static getCategoryOptions(categories) {
    // Helper function to get full folder path for categories with parents
    const getFullPath = (category) => {
      if (!category.parentId) return category.folderName || category.name;
      
      const parent = categories.find(cat => cat.id === category.parentId);
      if (!parent) return category.folderName || category.name;
      
      return `${getFullPath(parent)}/${category.folderName || category.name}`;
    };
    
    const options = categories.map(category => ({
      value: category.id,
      label: `📁 ${category.name}`,
      folder: getFullPath(category) // Use full path for nested categories
    }));
    
    // Add "Other" option
    options.push({
      value: 'other',
      label: '📁 Other/Miscellaneous',
      folder: 'Other'
    });
    
    return options;
  }
}