const fs = require('fs');
let code = fs.readFileSync('api/index.ts', 'utf-8');

// Fix /api/proxy to return 1 object
code = code.replace('data: proxies', 'data: proxies.length > 0 ? proxies[0] : null');

// Fix /api/lirik to prioritize plainLyrics
code = code.replace(/lyrics = response\.data\.syncedLyrics \|\| response\.data\.plainLyrics;/g, 'lyrics = response.data.plainLyrics || response.data.syncedLyrics;');
code = code.replace(/lyrics = bestMatch\.syncedLyrics \|\| bestMatch\.plainLyrics;/g, 'lyrics = bestMatch.plainLyrics || bestMatch.syncedLyrics;');

// Add /api/status endpoint before the fallback
const statusEndpoint = `
// Endpoint status
app.all('/api/status', (req, res) => {
  res.json({
    creator: "name_gg",
    status: true,
    data: {
      total_endpoints: 5,
      endpoints: [
        { path: "/api/gemini", method: "POST/GET", status: "Active" },
        { path: "/api/proxy", method: "GET", status: "Active" },
        { path: "/api/lirik", method: "POST/GET", status: "Active" },
        { path: "/api/yt-stalk", method: "POST/GET", status: "Active" },
        { path: "/api/status", method: "POST/GET", status: "Active" }
      ],
      message: "All systems operational"
    }
  });
});

// Endpoint fallback untuk cek status
`;
code = code.replace('// Endpoint fallback untuk cek status', statusEndpoint);

fs.writeFileSync('api/index.ts', code);
console.log('Patched api/index.ts');
