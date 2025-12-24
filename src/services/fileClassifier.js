// File classification patterns and logic
export const classPatterns = {
  class7: {
    patterns: [
      /(?:class|grade|std|standard)\s*(?:7|vii|seven)/i,
      /\b(?:7th|seventh)\s*(?:class|grade|standard)?\b/i,
      /(?:grade|std)\s*7\b/i
    ],
    folder: 'Class 7',
    keywords: ['class 7', 'grade 7', 'std 7', '7th', 'vii', 'seven']
  },
  class8: {
    patterns: [
      /(?:class|grade|std|standard)\s*(?:8|viii|eight)/i,
      /\b(?:8th|eighth)\s*(?:class|grade|standard)?\b/i,
      /(?:grade|std)\s*8\b/i
    ],
    folder: 'Class 8',
    keywords: ['class 8', 'grade 8', 'std 8', '8th', 'viii', 'eight']
  },
  class9: {
    patterns: [
      /(?:class|grade|std|standard)\s*(?:9|ix|nine)/i,
      /\b(?:9th|ninth)\s*(?:class|grade|standard)?\b/i,
      /(?:grade|std)\s*9\b/i
    ],
    folder: 'Class 9',
    keywords: ['class 9', 'grade 9', 'std 9', '9th', 'ix', 'nine']
  }
};

export const classOptions = [
  { value: 'class7', label: '📚 Class 7', folder: 'Class 7' },
  { value: 'class8', label: '📚 Class 8', folder: 'Class 8' },
  { value: 'class9', label: '📚 Class 9', folder: 'Class 9' },
  { value: 'other', label: '📁 Other/Miscellaneous', folder: 'Other' }
];

export class FileClassifier {
  static classifyFile(filename) {
    const cleanName = filename.toLowerCase();
    
    // Try to match each class pattern
    for (const [classKey, classData] of Object.entries(classPatterns)) {
      for (const pattern of classData.patterns) {
        if (pattern.test(cleanName)) {
          return {
            classification: classKey,
            confidence: 'high',
            folder: classData.folder,
            method: 'pattern'
          };
        }
      }
    }
    
    // Check for keyword matches (lower confidence)
    for (const [classKey, classData] of Object.entries(classPatterns)) {
      for (const keyword of classData.keywords) {
        if (cleanName.includes(keyword.toLowerCase())) {
          return {
            classification: classKey,
            confidence: 'medium',
            folder: classData.folder,
            method: 'keyword'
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
  
  static classifyFiles(videoFiles) {
    return videoFiles.map(file => {
      const classification = this.classifyFile(file.name);
      return {
        ...file,
        ...classification,
        id: file.name + '_' + Date.now() + Math.random(), // Unique ID for React keys
        selected: false // For bulk selection
      };
    });
  }
  
  static getClassificationSummary(classifiedFiles) {
    const summary = {
      class7: 0,
      class8: 0,
      class9: 0,
      unclassified: 0,
      total: classifiedFiles.length
    };
    
    classifiedFiles.forEach(file => {
      summary[file.classification] = (summary[file.classification] || 0) + 1;
    });
    
    return summary;
  }
}