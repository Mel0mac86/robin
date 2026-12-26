import { copyFileSync, statSync } from 'node:fs';
copyFileSync('dist/index.html', 'robin-hood.html');
console.log('robin-hood.html', (statSync('robin-hood.html').size / 1024).toFixed(0), 'KB');
