const fs = require('fs');
let code = fs.readFileSync('utils/scraper.ts', 'utf-8');

const replacement = `
  const checkers = Array.from({length: CONFIG.CHECK_CONCURRENCY}, () => checkWorker());
  
  await new Promise(resolve => {
    const interval = setInterval(() => {
      if (found.length >= limit || stopped) {
        stopped = true;
        clearInterval(interval);
        resolve(null);
      }
    }, 50);
    
    // Also resolve if all checkers naturally finish
    Promise.all(checkers).then(() => {
      clearInterval(interval);
      resolve(null);
    });
    
    // 15s timeout
    setTimeout(() => {
      stopped = true;
      clearInterval(interval);
      resolve(null);
    }, 15000);
  });
`;

code = code.replace(/const checkers = Array\.from\(\{length: CONFIG\.CHECK_CONCURRENCY\}, \(\) => checkWorker\(\)\);\s*\/\/ Wait for either checkers to finish finding limit proxies, or timeout \(15s\)\s*const timeoutPromise = new Promise\(r => setTimeout\(\(\) => \{ stopped = true; r\(null\); \}, 15000\)\);\s*await Promise\.race\(\[Promise\.all\(checkers\), timeoutPromise\]\);/g, replacement);

fs.writeFileSync('utils/scraper.ts', code);
console.log('Patched utils/scraper.ts');
