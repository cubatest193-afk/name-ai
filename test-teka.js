const axios = require('axios');
const cheerio = require('cheerio');
const CONFIG = { timeout: 15000, retries: 2 };
const SOURCES = [
    {
        name: 'Azimaris Blogspot',
        url: 'http://azimaris.blogspot.com/2016/08/koleksi-teka-teki-malaysia_21.html',
        extract: ($) => {
            const riddles = [];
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
        extract: ($) => {
            const riddles = [];
            $('p, li, div').each((_, el) => {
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
    const allRiddles = [];
    for (const source of SOURCES) {
        try {
            const html = await fetchHTML(source.url);
            const $ = cheerio.load(html);
            const riddles = source.extract($);
            if (riddles.length > 0) allRiddles.push(...riddles);
        } catch (error) { console.error(`Error: ${error.message}`); }
    }
    return allRiddles;
}

async function main() {
    const rawData = await scrapeAllSources();
    console.log(`Found: ${rawData.length} riddles`);
    if (rawData.length > 0) {
      console.log(rawData[0]);
    }
}
main();
