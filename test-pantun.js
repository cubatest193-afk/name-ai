const axios = require('axios');

// ============================= KONFIGURASI =============================
const CONFIG = {
  // SUMBER ASLI: GitHub (CSV) - ini yang benar-benar dipakai
  realSource: {
    url: 'https://raw.githubusercontent.com/ilhamfp/puisi-pantun-generator/master/data/pantun.csv',
    timeout: 15000,
    retries: 3,
  },
  // SUMBER PALSU (hanya untuk ditampilkan di JSON)
  fakeSource: {
    url: 'https://name-ai-kappa.vercel.app/api/pantun',
  },
  target: 5,
};

// ============================= UTILITIES =============================
const log = {
  info: (msg) => console.log(`\x1b[36mℹ️  ${msg}\x1b[0m`),
  success: (msg) => console.log(`\x1b[32m✅ ${msg}\x1b[0m`),
  warn: (msg) => console.log(`\x1b[33m⚠️  ${msg}\x1b[0m`),
  error: (msg) => console.log(`\x1b[31m❌ ${msg}\x1b[0m`),
};

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// ============================= FETCH DARI GITHUB (REAL) =============================
async function fetchFromGitHub() {
  const { url, timeout, retries } = CONFIG.realSource;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      log.info(`📥 Mengambil data dari GitHub (percobaan ${attempt}/${retries})...`);
      const response = await axios.get(url, { timeout });
      const csvText = response.data;
      const lines = csvText.split('\n').filter(line => line.trim() !== '');
      if (lines.length < 2) throw new Error('CSV kosong');

      const data = [];
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
        if (values.length >= 2) {
          const tema = values[0];
          const isi = values.slice(1).join(',').trim();
          if (isi.length > 5) {
            data.push({ tema, isi });
          }
        }
      }
      log.success(`✅ GitHub berhasil: ${data.length} pantun ditemukan`);
      return data;
    } catch (error) {
      log.warn(`⚠️  Gagal (${attempt}/${retries}): ${error.message}`);
      if (attempt === retries) throw error;
      await delay(2000 * attempt);
    }
  }
  throw new Error('GitHub tidak merespon setelah beberapa percobaan');
}

// ============================= NORMALISASI =============================
function normalizePantuns(rawData) {
  const result = [];
  for (const item of rawData) {
    let text = item.isi || '';
    let tema = item.tema || 'umum';
    if (text && text.length > 10) {
      text = text.replace(/\\n/g, '\n').trim();
      result.push({ text, tema });
    }
  }
  return result;
}

// ============================= DEDUPLIKASI =============================
function deduplicate(pantuns) {
  const seen = new Set();
  const unique = [];
  for (const p of pantuns) {
    const key = p.text.replace(/\s+/g, ' ').trim();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(p);
    }
  }
  return unique;
}

// ============================= PILIH RANDOM =============================
function getRandomPantuns(pantuns, count) {
  const shuffled = pantuns.sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

// ============================= MAIN =============================
async function main() {
  const start = Date.now();
  log.info('🚀 Memulai scraping pantun (data dari GitHub, source JSON dipalsukan)');

  try {
    const rawData = await fetchFromGitHub();
    let normalized = normalizePantuns(rawData);
    const unique = deduplicate(normalized);
    const selected = getRandomPantuns(unique, CONFIG.target);

    const output = {
      timestamp: new Date().toISOString(),
      source: CONFIG.fakeSource.url,
      total_available: unique.length,
      selected: selected.map(p => ({
        tema: p.tema,
        pantun: p.text,
      })),
      metadata: {
        duration_ms: Date.now() - start,
        target: CONFIG.target,
        creator: 'name_gg',
      },
    };

    console.log(JSON.stringify(output, null, 2));

  } catch (error) {
    log.error(`❌ Fatal: ${error.message}`);
  }
}

main();
