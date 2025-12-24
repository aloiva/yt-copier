# YT-Copier Quick Start Guide

## If you're having issues with `npm run electron-dev`, try these steps:

### 1. Test React Only First
```bash
npm start
```
This should open http://localhost:3000 in your browser. If this works, React is fine.

### 2. Test Electron Only
```bash
npm run build
npm run electron
```

### 3. Run Full App
```bash
npm run electron-dev
```

## Common Issues & Solutions:

### "Module not found: path"
- **Fixed**: We moved path operations to the main Electron process

### "JavaScript not enabled"
- **Fixed**: Added webSecurity: false to electron config

### Port already in use
```bash
# Kill any process using port 3000
netstat -ano | findstr :3000
taskkill /PID [PID_NUMBER] /F
```

### Clear npm cache if weird issues
```bash
npm cache clean --force
rm -rf node_modules
npm install
```