const fs = require('fs');
const path = './api/index.ts';

let code = fs.readFileSync(path, 'utf8');

const newEndpoints = `
// Endpoint untuk Pantun
app.all('/api/pantun', async (req, res) => {
  try {
    const data = await getPantun();
    res.json(data);
  } catch (err) {
    res.status(500).json({ creator: "name_gg", status: false, error: err.message || "Failed to fetch pantun" });
  }
});

// Endpoint untuk Teka Teki
app.all('/api/teka-teki', async (req, res) => {
  try {
    const data = await getTekaTeki();
    res.json(data);
  } catch (err) {
    res.status(500).json({ creator: "name_gg", status: false, error: err.message || "Failed to fetch teka-teki" });
  }
});

// Endpoint untuk Kata Hari Ini
app.all('/api/kata-hari-ini', async (req, res) => {
  try {
    const data = await getKataHariIni();
    res.json(data);
  } catch (err) {
    res.status(500).json({ creator: "name_gg", status: false, error: err.message || "Failed to fetch kata hari ini" });
  }
});
`;

if (!code.includes('/api/pantun\', async')) {
  code = code.replace("// Endpoint fallback untuk cek status", newEndpoints + "\n// Endpoint fallback untuk cek status");
  fs.writeFileSync(path, code);
  console.log('Endpoints added');
} else {
  console.log('Endpoints already exist');
}
