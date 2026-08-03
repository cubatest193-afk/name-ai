const fs = require('fs');
let code = fs.readFileSync('api/index.ts', 'utf-8');

// Adding imports for the 2 new endpoints
code = code.replace(
  `import { getKataHariIni } from '../utils/kata.js';`,
  `import { getKataHariIni } from '../utils/kata.js';
import { checkFreeFireUID } from '../utils/ff-stalk.js';
import { chatUncensored } from '../utils/unsensor-ai.js';`
);

// Updating the status endpoint
const newStatusEndpoint = `
// Endpoint status
app.all('/api/status', (req, res) => {
  res.json({
    creator: "name_gg",
    status: true,
    data: {
      total_endpoints: 10,
      endpoints: [
        { path: "/api/gemini", method: "POST/GET", status: "Active" },
        { path: "/api/proxy", method: "GET", status: "Active" },
        { path: "/api/lirik", method: "POST/GET", status: "Active" },
        { path: "/api/yt-stalk", method: "POST/GET", status: "Active" },
        { path: "/api/pantun", method: "POST/GET", status: "Active" },
        { path: "/api/teka-teki", method: "POST/GET", status: "Active" },
        { path: "/api/kata-hari-ini", method: "POST/GET", status: "Active" },
        { path: "/api/ff-stalk", method: "POST/GET", status: "Active" },
        { path: "/api/unsensor-ai", method: "POST/GET", status: "Active" },
        { path: "/api/status", method: "POST/GET", status: "Active" }
      ],
      message: "All systems operational"
    }
  });
});
`;

code = code.replace(/\/\/ Endpoint status[\s\S]*?\/\/ Endpoint fallback untuk cek status/, newStatusEndpoint + '\n// Endpoint fallback untuk cek status');

const additionalEndpoints = `

// Endpoint untuk ff-stalk
app.all('/api/ff-stalk', async (req, res) => {
  const uid = req.body.uid || req.query.q || req.query.uid;
  if (!uid) {
    return res.status(400).json({ creator: "name_gg", status: false, error: "UID is required" });
  }

  try {
    const data = await checkFreeFireUID(uid as string);
    if (data) {
      res.json({ creator: "name_gg", status: true, data });
    } else {
      res.status(404).json({ creator: "name_gg", status: false, error: "Not found or API failed" });
    }
  } catch (err: any) {
    res.status(500).json({ creator: "name_gg", status: false, error: err.message || "Failed to fetch ff-stalk" });
  }
});

// Endpoint untuk unsensor-ai
app.all('/api/unsensor-ai', async (req, res) => {
  const prompt = req.body.prompt || req.query.q || req.query.prompt;
  const isNew = req.body.new === 'true' || req.query.new === 'true';

  if (!prompt) {
    return res.status(400).json({ creator: "name_gg", status: false, error: "Prompt is required" });
  }

  try {
    const data = await chatUncensored(prompt as string, isNew);
    if (data.success) {
      res.json(data);
    } else {
      res.status(500).json(data);
    }
  } catch (err: any) {
    res.status(500).json({ creator: "name_gg", status: false, error: err.message || "Failed to chat" });
  }
});

// Endpoint fallback untuk cek status
`;

code = code.replace('// Endpoint fallback untuk cek status', additionalEndpoints);

fs.writeFileSync('api/index.ts', code);
console.log('Patched api/index.ts');
