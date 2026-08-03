import axios from 'axios';
import * as cheerio from 'cheerio';

const CONFIG = {
    timeout: 15000,
    retries: 2,
    fakeSource: {
        url: 'https://name-ai-kappa.vercel.app/api/kata-hari-ini',
    },
};

const SOURCES = [
    {
        name: 'detik.com',
        url: 'https://www.detik.com/sulsel/berita/d-8146370/110-kata-kata-hari-ini-yang-singkat-pesan-bijak-lucu-hingga-penuh-semangat',
        extract: ($: any) => {
            const quotes: string[] = [];
            $('p').each((_: any, el: any) => {
                const text = $(el).text().trim();
                const matches = text.match(/[-–•]\s*([^.\n]+[.|!?])/g);
                if (matches) {
                    for (const match of matches) {
                        const clean = match.replace(/^[-–•]\s*/, '').trim();
                        if (clean.length > 10 && clean.length < 300) quotes.push(clean);
                    }
                }
                const quoteMatches = text.match(/["“]([^"“”]+)["”]/g);
                if (quoteMatches) {
                    for (const q of quoteMatches) {
                        const clean = q.replace(/["“”]/g, '').trim();
                        if (clean.length > 10 && clean.length < 300) quotes.push(clean);
                    }
                }
            });
            return quotes;
        }
    },
    {
        name: 'Media Indonesia',
        url: 'https://mediaindonesia.com/jelita/817555/100-quote-of-the-day-indonesia-singkat--keren-inspirasi-harian-untuk-semangat-hidup',
        extract: ($: any) => {
            const quotes: string[] = [];
            $('p').each((_: any, el: any) => {
                const text = $(el).text().trim();
                const matches = text.match(/[-–•]\s*([^.\n]+[.|!?])/g);
                if (matches) {
                    for (const match of matches) {
                        const clean = match.replace(/^[-–•]\s*/, '').trim();
                        if (clean.length > 10 && clean.length < 300) quotes.push(clean);
                    }
                }
                const quoteMatches = text.match(/["“]([^"“”]+)["”]/g);
                if (quoteMatches) {
                    for (const q of quoteMatches) {
                        const clean = q.replace(/["“”]/g, '').trim();
                        if (clean.length > 10 && clean.length < 300) quotes.push(clean);
                    }
                }
            });
            return quotes;
        }
    },
    {
        name: 'Merdeka.com',
        url: 'https://www.merdeka.com/trending/50-quotes-of-the-day-indonesia-singkat-yang-keren-dan-punya-makna-mendalam-200418-mvk.html',
        extract: ($: any) => {
            const quotes: string[] = [];
            $('p').each((_: any, el: any) => {
                const text = $(el).text().trim();
                const numMatches = text.match(/\d+\.\s*([^.\n]+[.|!?])/g);
                if (numMatches) {
                    for (const m of numMatches) {
                        const clean = m.replace(/^\d+\.\s*/, '').trim();
                        if (clean.length > 10 && clean.length < 300) quotes.push(clean);
                    }
                }
                const dashMatches = text.match(/[-–•]\s*([^.\n]+[.|!?])/g);
                if (dashMatches) {
                    for (const m of dashMatches) {
                        const clean = m.replace(/^[-–•]\s*/, '').trim();
                        if (clean.length > 10 && clean.length < 300) quotes.push(clean);
                    }
                }
                const quoteMatches = text.match(/["“]([^"“”]+)["”]/g);
                if (quoteMatches) {
                    for (const q of quoteMatches) {
                        const clean = q.replace(/["“”]/g, '').trim();
                        if (clean.length > 10 && clean.length < 300) quotes.push(clean);
                    }
                }
            });
            return quotes;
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
                    'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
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
    const allQuotes: string[] = [];
    for (const source of SOURCES) {
        try {
            const html = await fetchHTML(source.url);
            const $ = cheerio.load(html);
            const quotes = source.extract($);
            if (quotes.length > 0) {
                allQuotes.push(...quotes);
            }
        } catch (error) {
            // ignore
        }
        await delay(1000);
    }
    return allQuotes;
}

function filterAndDeduplicate(quotes: string[]) {
    const filtered = quotes.filter(q => q.length > 15 && q.length < 300);
    const seen = new Set();
    const unique = [];
    for (const q of filtered) {
        const key = q.replace(/\s+/g, ' ').trim().toLowerCase();
        if (!seen.has(key)) {
            seen.add(key);
            unique.push(q);
        }
    }
    return unique;
}

export async function getKataHariIni() {
    const start = Date.now();
    const rawData = await scrapeAllSources();
    if (rawData.length === 0) {
        throw new Error('Tiada data kata-kata ditemui.');
    }
    const unique = filterAndDeduplicate(rawData);
    const randomIndex = Math.floor(Math.random() * unique.length);
    const selected = unique[randomIndex];

    return {
        timestamp: new Date().toISOString(),
        source: CONFIG.fakeSource.url,
        total_available: unique.length,
        selected: {
            kata: selected,
        },
        metadata: {
            duration_ms: Date.now() - start,
            creator: 'name_gg',
        },
    };
}
