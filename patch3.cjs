const fs = require('fs');
let code = fs.readFileSync('api/index.ts', 'utf-8');

// Adding imports for the 3 new endpoints
code = code.replace(
  `import { scrapeAndCheckProxies } from '../utils/scraper.js';`,
  `import { scrapeAndCheckProxies } from '../utils/scraper.js';
import { getPantun } from '../utils/pantun.js';
import { getTekaTeki } from '../utils/tekateki.js';
import { getKataHariIni } from '../utils/kata.js';`
);

// Updating the status endpoint
const newStatusEndpoint = `
// Endpoint status
app.all('/api/status', (req, res) => {
  res.json({
    creator: "name_gg",
    status: true,
    data: {
      total_endpoints: 8,
      endpoints: [
        { path: "/api/gemini", method: "POST/GET", status: "Active" },
        { path: "/api/proxy", method: "GET", status: "Active" },
        { path: "/api/lirik", method: "POST/GET", status: "Active" },
        { path: "/api/yt-stalk", method: "POST/GET", status: "Active" },
        { path: "/api/pantun", method: "POST/GET", status: "Active" },
        { path: "/api/teka-teki", method: "POST/GET", status: "Active" },
        { path: "/api/kata-hari-ini", method: "POST/GET", status: "Active" },
        { path: "/api/status", method: "POST/GET", status: "Active" }
      ],
      message: "All systems operational"
    }
  });
});
`;

code = code.replace(/\/\/ Endpoint status[\s\S]*?\/\/ Endpoint fallback untuk cek status/, newStatusEndpoint + '\n// Endpoint fallback untuk cek status');

const additionalEndpoints = `

// Endpoint untuk pantun
app.all('/api/pantun', async (req, res) => {
  try {
    const data = await getPantun();
    res.json({ creator: "name_gg", status: true, data });
  } catch (err: any) {
    res.status(500).json({ creator: "name_gg", status: false, error: err.message || "Failed to fetch pantun" });
  }
});

// Endpoint untuk teka-teki
app.all('/api/teka-teki', async (req, res) => {
  try {
    const data = await getTekaTeki();
    res.json({ creator: "name_gg", status: true, data });
  } catch (err: any) {
    res.status(500).json({ creator: "name_gg", status: false, error: err.message || "Failed to fetch teka-teki" });
  }
});

// Endpoint untuk kata hari ini
app.all('/api/kata-hari-ini', async (req, res) => {
  try {
    const data = await getKataHariIni();
    res.json({ creator: "name_gg", status: true, data });
  } catch (err: any) {
    res.status(500).json({ creator: "name_gg", status: false, error: err.message || "Failed to fetch kata hari ini" });
  }
});

// Endpoint fallback untuk cek status
`;

code = code.replace('// Endpoint fallback untuk cek status', additionalEndpoints);

fs.writeFileSync('api/index.ts', code);
console.log('Patched api/index.ts');
