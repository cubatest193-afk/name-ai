const fs = require('fs');
let code = fs.readFileSync('api/index.ts', 'utf-8');

// Fix lirik endpoint for full lyrics in the response formatting
code = code.replace(
  /return res\.json\(\{\s*creator: "name_gg",\s*status: true,\s*lyrics: lyrics,\s*isSynced: isSynced,\s*source: isSynced \? 'synced' : 'plain'\s*\}\);/,
  `return res.json({ 
        creator: "name_gg",
        status: true, 
        lyrics: lyrics,
        isSynced: isSynced,
        source: isSynced ? 'synced' : 'plain',
        fullLyrics: lyrics
      });`
);

fs.writeFileSync('api/index.ts', code);
console.log('Patched api/index.ts');
