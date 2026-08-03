const axios = require('axios');
const cheerio = require('cheerio');
const CONFIG = { timeout: 15000, retries: 2 };
const SOURCES = [
    {
        name: 'detik.com',
        url: 'https://www.detik.com/sulsel/berita/d-8146370/110-kata-kata-hari-ini-yang-singkat-pesan-bijak-lucu-hingga-penuh-semangat',
        extract: ($) => {
            const quotes = [];
            $('p').each((_, el) => {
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
        extract: ($) => {
            const quotes = [];
            $('p').each((_, el) => {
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
        extract: ($) => {
            const quotes = [];
            $('p').each((_, el) => {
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

const USER_AGENTS = ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'];
const randomUA = () => USER_AGENTS[0];

async function fetchHTML(url) {
    const response = await axios.get(url, {
        headers: { 'User-Agent': randomUA(), 'Accept': 'text/html' },
        timeout: CONFIG.timeout,
    });
    return response.data;
}

async function scrapeAllSources() {
    const allQuotes = [];
    for (const source of SOURCES) {
        try {
            const html = await fetchHTML(source.url);
            const $ = cheerio.load(html);
            const quotes = source.extract($);
            if (quotes.length > 0) allQuotes.push(...quotes);
        } catch (error) { console.error(`Error: ${error.message}`); }
    }
    return allQuotes;
}

async function main() {
    const rawData = await scrapeAllSources();
    console.log(`Found: ${rawData.length} quotes`);
    if (rawData.length > 0) {
      console.log(rawData[0]);
    }
}
main();
