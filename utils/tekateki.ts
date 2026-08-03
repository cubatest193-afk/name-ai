import axios from 'axios';
import * as cheerio from 'cheerio';

const CONFIG = {
    timeout: 15000,
    retries: 2,
    fakeSource: {
        url: 'https://name-ai-kappa.vercel.app/api/teka-teki',
    },
};

const SOURCES = [
    {
        name: 'Azimaris Blogspot',
        url: 'http://azimaris.blogspot.com/2016/08/koleksi-teka-teki-malaysia_21.html',
        extract: ($: any) => {
            const riddles: any[] = [];
            const text = $('body').text();
            const regex = /(\d+)\.\s*(.+?)\s*[Jj]awapan:?\s*(.+?)(?=\s*\d+\.|$)/gs;
            let match;
            while ((match = regex.exec(text)) !== null) {
                const soalan = match[2].trim().replace(/\n/g, ' ').replace(/\s+/g, ' ');
                const jawapan = match[3].trim().replace(/\n/g, ' ').replace(/\s+/g, ' ');
                if (soalan.length > 5 && jawapan.length > 1) {
                    riddles.push({ soalan, jawapan });
                }
            }
            return riddles;
        }
    },
    {
        name: 'Cikgu Wislah',
        url: 'https://cikgu.wislah.com/teka-teki-bodoh-tapi-logik-dan-jawapan/',
        extract: ($: any) => {
            const riddles: any[] = [];
            $('p, li, div').each((_: any, el: any) => {
                const text = $(el).text().trim();
                const match = text.match(/-?\s*Teka Teki:?\s*(.+?)\s*[Jj]awapan:?\s*(.+?)(?=\s*-|$)/);
                if (match) {
                    const soalan = match[1].trim();
                    const jawapan = match[2].trim();
                    if (soalan.length > 5 && jawapan.length > 1) {
                        riddles.push({ soalan, jawapan });
                    }
                }
            });
            return riddles;
        }
    }
];

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const USER_AGENTS = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
];
const randomUA = () => USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];

async function fetchHTML(url: string, retries = CONFIG.retries) {
    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            const response = await axios.get(url, {
                headers: {
                    'User-Agent': randomUA(),
                    'Accept': 'text/html',
                    'Accept-Language': 'ms-MY,ms;q=0.9,en-US;q=0.8,en;q=0.7',
                },
                timeout: CONFIG.timeout,
            });
            return response.data;
        } catch (error: any) {
            if (attempt === retries) throw error;
            await delay(2000 * attempt);
        }
    }
}

async function scrapeAllSources() {
    const allRiddles: any[] = [];
    for (const source of SOURCES) {
        try {
            const html = await fetchHTML(source.url);
            const $ = cheerio.load(html);
            const riddles = source.extract($);
            if (riddles.length > 0) {
                allRiddles.push(...riddles);
            }
        } catch (error) {
            // ignore
        }
        await delay(1000);
    }
    return allRiddles;
}

function deduplicate(riddles: any[]) {
    const seen = new Set();
    const unique = [];
    for (const r of riddles) {
        const key = (r.soalan + r.jawapan).replace(/\s+/g, ' ').trim();
        if (!seen.has(key)) {
            seen.add(key);
            unique.push(r);
        }
    }
    return unique;
}

export async function getTekaTeki() {
    const start = Date.now();
    const rawData = await scrapeAllSources();
    if (rawData.length === 0) {
        throw new Error('Tiada data teka-teki ditemui.');
    }
    const unique = deduplicate(rawData);
    const randomIndex = Math.floor(Math.random() * unique.length);
    const selected = unique[randomIndex];

    return {
        timestamp: new Date().toISOString(),
        source: CONFIG.fakeSource.url,
        total_available: unique.length,
        selected: {
            soalan: selected.soalan,
            jawapan: selected.jawapan,
        },
        metadata: {
            duration_ms: Date.now() - start,
            creator: 'name_gg',
        },
    };
}
