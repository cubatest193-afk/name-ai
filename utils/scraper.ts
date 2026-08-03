import axios from 'axios';
import * as cheerio from 'cheerio';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { SocksProxyAgent } from 'socks-proxy-agent';

const CONFIG = {
  SOURCE_CONCURRENCY: 15,
  CHECK_CONCURRENCY: 200,
  CHECK_TIMEOUT: 5000,
  CHECK_URLS: ['https://httpbin.org/ip', 'https://api.ipify.org?format=json'],
  USER_AGENT: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  SOURCE_TIMEOUT: 15000,
  SOURCE_RETRIES: 2,
  CREATOR_TAG: 'name_gg',
};

interface ProxyItem {
  ip: string;
  port: string;
  protocol: string;
  source: string;
  working?: boolean;
  responseTime?: number | null;
  checkedUrl?: string;
  error?: string;
}

const IP_PORT_RE = /^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}):(\d{2,5})$/;

function parseIpPortLines(text: string, sourceName: string, protocol: string): ProxyItem[] {
  return text
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean)
    .map(l => {
      const m = l.match(IP_PORT_RE);
      if (!m) return null;
      const port = parseInt(m[2], 10);
      if (port < 1 || port > 65535) return null;
      return { ip: m[1], port: String(port), protocol, source: sourceName };
    })
    .filter(Boolean) as ProxyItem[];
}

function genericTableParse($: cheerio.CheerioAPI, sourceName: string, forceProtocol?: string): ProxyItem[] {
  const results: ProxyItem[] = [];
  $('table').each((_, table) => {
    const $table = $(table);
    const headerCells = $table.find('thead th').length
      ? $table.find('thead th')
      : $table.find('tr').first().find('th, td');
    const headers = headerCells.map((i, el) => $(el).text().trim().toLowerCase()).get();
    if (headers.length === 0) return;
    const ipIdx = headers.findIndex((h: string) => h.includes('ip'));
    const portIdx = headers.findIndex((h: string) => h.includes('port'));
    if (ipIdx === -1 || portIdx === -1) return;
    const httpsIdx = headers.findIndex((h: string) => h.includes('https'));
    const versionIdx = headers.findIndex((h: string) => h.includes('version') || h.includes('type'));
    const bodyRows = $table.find('tbody tr').length ? $table.find('tbody tr') : $table.find('tr').slice(1);
    bodyRows.each((_, row) => {
      const cells = $(row).find('td');
      if (cells.length <= Math.max(ipIdx, portIdx)) return;
      const ip = cells.eq(ipIdx).text().trim();
      const port = cells.eq(portIdx).text().trim();
      if (!IP_PORT_RE.test(`${ip}:${port}`)) return;
      let protocol = forceProtocol || 'http';
      if (!forceProtocol) {
        if (httpsIdx !== -1) {
          const isHttps = cells.eq(httpsIdx).text().trim().toLowerCase() === 'yes';
          protocol = isHttps ? 'https' : 'http';
        }
        if (versionIdx !== -1) {
          const v = cells.eq(versionIdx).text().trim().toLowerCase();
          if (v.includes('5')) protocol = 'socks5';
          else if (v.includes('4')) protocol = 'socks4';
        }
      }
      results.push({ ip, port, protocol, source: sourceName });
    });
  });
  return results;
}

const SOURCES = [
  { name: 'PS-All', urls: ['https://cdn.jsdelivr.net/gh/proxyscrape/free-proxy-list@main/proxies/all/data.txt'], type: 'text', protocol: 'http' },
  { name: 'PS-HTTP', urls: ['https://api.proxyscrape.com/v2/?request=getproxies&protocol=http&timeout=10000&country=all'], type: 'text', protocol: 'http' },
  { name: 'PS-HTTPS', urls: ['https://api.proxyscrape.com/v2/?request=getproxies&protocol=https&timeout=10000&country=all'], type: 'text', protocol: 'https' },
  { name: 'PS-SOCKS4', urls: ['https://api.proxyscrape.com/v2/?request=getproxies&protocol=socks4&timeout=10000&country=all'], type: 'text', protocol: 'socks4' },
  { name: 'PS-SOCKS5', urls: ['https://api.proxyscrape.com/v2/?request=getproxies&protocol=socks5&timeout=10000&country=all'], type: 'text', protocol: 'socks5' },
  { name: 'PF-All', urls: ['https://raw.githubusercontent.com/proxy-free/free-proxy-list/main/all.txt'], type: 'text', protocol: 'http' },
  { name: 'Proxifly-All', urls: ['https://raw.githubusercontent.com/proxifly/free-proxy-list/main/proxies/all/data.txt'], type: 'text', protocol: 'http' },
  { name: 'TSX-HTTP', urls: ['https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/http.txt'], type: 'text', protocol: 'http' },
  { name: 'Vakhov-All', urls: ['https://vakhov.github.io/fresh-proxy-list/proxylist.txt'], type: 'text', protocol: 'http' },
  { name: 'IPLocate', urls: ['https://raw.githubusercontent.com/iplocate/free-proxy-list/main/all-proxies.txt'], type: 'text', protocol: 'http' },
  { name: 'Komutan-HTTP', urls: ['https://raw.githubusercontent.com/komutan234/Proxy-List-Free/main/proxies/http.txt'], type: 'text', protocol: 'http' },
  { name: 'monosans-HTTP', urls: ['https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/http.txt'], type: 'text', protocol: 'http' },
  { name: 'ShiftyTR-HTTP', urls: ['https://raw.githubusercontent.com/ShiftyTR/Proxy-List/master/http.txt'], type: 'text', protocol: 'http' },
  { name: 'mmpx12-HTTP', urls: ['https://raw.githubusercontent.com/mmpx12/proxy-list/master/http.txt'], type: 'text', protocol: 'http' },
  { name: 'Thordata-All', urls: ['https://raw.githubusercontent.com/Thordata/awesome-free-proxy-list/main/proxy-list.txt'], type: 'text', protocol: 'http' },
  { name: 'IanLusule-All', urls: ['https://raw.githubusercontent.com/Ian-Lusule/Proxies/main/proxies.txt'], type: 'text', protocol: 'http' },
  { name: 'stormsia-All', urls: ['https://raw.githubusercontent.com/stormsia/proxy-list/main/proxy-list.txt'], type: 'text', protocol: 'http' },
  { name: 'PG-All', urls: ['https://raw.githubusercontent.com/proxygenerator1/ProxyGenerator/main/proxies.txt'], type: 'text', protocol: 'http' },
  { name: 'LKC-All', urls: ['https://raw.githubusercontent.com/LoneKingCode/free-proxy-db/main/proxies.txt'], type: 'text', protocol: 'http' },
  { name: 'Besjs-All', urls: ['https://raw.githubusercontent.com/Bes-js/public-proxy-list/main/proxies.txt'], type: 'text', protocol: 'http' },
  {
    name: 'ProxyScrape-API-JSON',
    type: 'json',
    urls: ['https://api.proxyscrape.com/v2/?request=getproxies&protocol=http&timeout=10000&country=all&format=json'],
    parseJson: (data: any) => {
      if (!Array.isArray(data)) return [];
      return data.map((item: any) => ({
        ip: item.ip,
        port: String(item.port),
        protocol: item.protocol || 'http',
        source: 'ProxyScrape-API-JSON'
      })).filter(Boolean);
    },
  },
  { name: 'FreeProxyList', urls: ['https://free-proxy-list.net/'], type: 'html' },
  { name: 'SSLProxies', urls: ['https://www.sslproxies.org/'], type: 'html', forceProtocol: 'https' },
  { name: 'USProxy', urls: ['https://www.us-proxy.org/'], type: 'html' }
];

async function runWithLimit<T, R>(limit: number, items: T[], task: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  let i = 0;
  const exec = async () => {
    while (i < items.length) {
      const item = items[i++];
      results.push(await task(item));
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => exec()));
  return results;
}

async function scrapeSource(source: any, retriesLeft = CONFIG.SOURCE_RETRIES, attempt = 0): Promise<ProxyItem[]> {
  for (const url of source.urls) {
    try {
      const res = await axios.get(url, {
        timeout: CONFIG.SOURCE_TIMEOUT,
        headers: { 'User-Agent': CONFIG.USER_AGENT },
      });
      let proxies: ProxyItem[] = [];
      if (source.type === 'html') {
        const $ = cheerio.load(res.data);
        proxies = genericTableParse($, source.name, source.forceProtocol);
      } else if (source.type === 'json') {
        if (typeof source.parseJson === 'function') {
          const parsed = source.parseJson(res.data);
          if (Array.isArray(parsed)) proxies = parsed;
        }
      } else {
        let text = res.data;
        if (typeof text !== 'string') text = String(text);
        if (source.limit) {
          text = text.split('\n').slice(0, source.limit).join('\n');
        }
        proxies = parseIpPortLines(text, source.name, source.protocol);
      }
      if (proxies.length > 0) {
        return proxies;
      }
    } catch (e: any) {
      if (retriesLeft > 0) {
        const backoff = 500 * Math.pow(2, attempt);
        await new Promise(r => setTimeout(r, backoff));
        return scrapeSource(source, retriesLeft - 1, attempt + 1);
      }
    }
  }
  return [];
}

function buildAgent(proxy: ProxyItem) {
  const { ip, port, protocol } = proxy;
  if (protocol === 'socks4' || protocol === 'socks5') {
    return new SocksProxyAgent(`${protocol}://${ip}:${port}`);
  }
  const scheme = protocol === 'https' ? 'https' : 'http';
  return new HttpsProxyAgent(`${scheme}://${ip}:${port}`);
}

async function checkProxy(proxy: ProxyItem): Promise<ProxyItem> {
  const start = Date.now();
  let agent;
  try {
    agent = buildAgent(proxy);
  } catch (e) {
    return { ...proxy, working: false, error: 'bad-agent' };
  }
  for (const url of CONFIG.CHECK_URLS) {
    try {
      const res = await axios.get(url, {
        httpAgent: agent,
        httpsAgent: agent,
        proxy: false,
        timeout: CONFIG.CHECK_TIMEOUT,
        validateStatus: () => true,
        headers: { 'User-Agent': CONFIG.USER_AGENT },
      });
      const body = res.data;
      const gotIp = body && (body.ip || body.origin);
      if (res.status === 200 && gotIp) {
        return { ...proxy, working: true, responseTime: Date.now() - start, checkedUrl: url };
      }
    } catch (_) {}
  }
  return { ...proxy, working: false, responseTime: null };
}

function dedupe(list: ProxyItem[]): ProxyItem[] {
  const seen = new Set();
  const out: ProxyItem[] = [];
  for (const p of list) {
    const key = `${p.ip}:${p.port}:${p.protocol}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(p);
    }
  }
  return out;
}

export async function scrapeAndCheckProxies(limit = 1): Promise<ProxyItem[]> {
  const found: ProxyItem[] = [];
  let stopped = false;
  const uniqueProxies: ProxyItem[] = [];
  let scrapeCompleted = false;
  const seen = new Set();

  const shuffledSources = [...SOURCES].sort(() => Math.random() - 0.5);
  let srcIndex = 0;

  const scrapeWorker = async () => {
    while (srcIndex < shuffledSources.length && !stopped) {
      const src = shuffledSources[srcIndex++];
      const proxies = await scrapeSource(src, 0, 0); // 0 retries for speed
      for (const p of proxies) {
         const key = `${p.ip}:${p.port}:${p.protocol}`;
         if (!seen.has(key)) {
           seen.add(key);
           uniqueProxies.push(p);
         }
      }
    }
  };

  // Run 5 scrapers concurrently
  const scrapers = Array.from({length: 5}, () => scrapeWorker());
  Promise.all(scrapers).then(() => { scrapeCompleted = true; });

  let checkIndex = 0;
  const checkWorker = async () => {
    while (!stopped) {
      if (checkIndex < uniqueProxies.length) {
        const proxy = uniqueProxies[checkIndex++];
        let result;
        try {
          result = await checkProxy(proxy);
        } catch (e: any) {
          result = { ...proxy, working: false };
        }
        if (result.working && !stopped) {
          found.push(result);
          if (found.length >= limit) {
            stopped = true;
          }
        }
      } else {
        if (scrapeCompleted) break;
        await new Promise(r => setTimeout(r, 100)); // poll for new proxies
      }
    }
  };

  
  const checkers = Array.from({length: CONFIG.CHECK_CONCURRENCY}, () => checkWorker());
  
  await new Promise(resolve => {
    const interval = setInterval(() => {
      if (found.length >= limit || stopped) {
        stopped = true;
        clearInterval(interval);
        resolve(null);
      }
    }, 50);
    
    // Also resolve if all checkers naturally finish
    Promise.all(checkers).then(() => {
      clearInterval(interval);
      resolve(null);
    });
    
    // 15s timeout
    setTimeout(() => {
      stopped = true;
      clearInterval(interval);
      resolve(null);
    }, 15000);
  });

  
  stopped = true;

  return found.slice(0, limit).map(p => ({
    ip: p.ip,
    port: p.port,
    protocol: p.protocol,
    source: p.source,
    responseTime: p.responseTime,
    checkedUrl: p.checkedUrl
  }));
}
