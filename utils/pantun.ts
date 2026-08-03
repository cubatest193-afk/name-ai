import axios from 'axios';

const CONFIG = {
  realSource: {
    url: 'https://raw.githubusercontent.com/ilhamfp/puisi-pantun-generator/master/data/pantun.csv',
    timeout: 15000,
    retries: 3,
  },
  fakeSource: {
    url: 'https://name-ai-kappa.vercel.app/api/pantun',
  },
  target: 5,
};

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function fetchFromGitHub() {
  const { url, timeout, retries } = CONFIG.realSource;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await axios.get(url, { timeout });
      const csvText = response.data;
      const lines = csvText.split('\n').filter((line: string) => line.trim() !== '');
      if (lines.length < 2) throw new Error('CSV kosong');

      const data = [];
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map((v: string) => v.trim().replace(/^"|"$/g, ''));
        if (values.length >= 2) {
          const tema = values[0];
          const isi = values.slice(1).join(',').trim();
          if (isi.length > 5) {
            data.push({ tema, isi });
          }
        }
      }
      return data;
    } catch (error: any) {
      if (attempt === retries) throw error;
      await delay(2000 * attempt);
    }
  }
  throw new Error('GitHub tidak merespon setelah beberapa percobaan');
}

function normalizePantuns(rawData: any[]) {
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

function deduplicate(pantuns: any[]) {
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

function getRandomPantuns(pantuns: any[], count: number) {
  const shuffled = pantuns.sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

export async function getPantun() {
  const start = Date.now();
  const rawData = await fetchFromGitHub();
  let normalized = normalizePantuns(rawData);
  const unique = deduplicate(normalized);
  const selected = getRandomPantuns(unique, CONFIG.target);

  return {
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
}
