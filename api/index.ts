import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import axios from 'axios';
// @ts-ignore
import { Gemini } from 'gemini-web-sdk';
import { scrapeAndCheckProxies } from '../utils/scraper.js';
import { getPantun } from '../utils/pantun.js';
import { getTekaTeki } from '../utils/tekateki.js';
import { getKataHariIni } from '../utils/kata.js';
import { checkFreeFireUID } from '../utils/ff-stalk.js';
import { chatUncensored } from '../utils/unsensor-ai.js';

const app = express();

app.set('trust proxy', 1);

// Konfigurasi CORS agar API bisa diakses dari mana saja
app.use(cors());
app.use(express.json());

// Sistem Anti-Spam (Block 2 Jam jika melebihi limit)
const blockedIPs = new Map<string, number>();

const checkBlockList = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (blockedIPs.has(ip)) {
    const blockUntil = blockedIPs.get(ip)!;
    if (Date.now() < blockUntil) {
      const remainingMinutes = Math.ceil((blockUntil - Date.now()) / (60 * 1000));
      return res.status(429).json({
        creator: "name_gg",
        status: false,
        error: `Anda terdeteksi spam. Akses diblokir selama 2 jam. Silakan coba lagi dalam ${remainingMinutes} menit.`
      });
    } else {
      blockedIPs.delete(ip);
    }
  }
  next();
};

const apiLimiter = rateLimit({
  windowMs: 2 * 60 * 1000, // 2 menit
  max: 200, // Limit 200 request per 2 menit
  handler: (req, res) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    // Block IP selama 2 jam (2 * 60 * 60 * 1000 ms)
    const blockUntil = Date.now() + 2 * 60 * 60 * 1000;
    blockedIPs.set(ip, blockUntil);
    
    res.status(429).json({
      creator: "name_gg",
      status: false,
      error: "Rate limit exceeded (200 requests / 2 mins). Anda telah diblokir selama 2 jam karena spam."
    });
  }
});

let geminiClient: any = null;
let currentChatSession: any = null;
let activeModel = 'gemini-3-flash';

const ALLOWED_MODELS = ['gemini-3-pro', 'gemini-3-flash', 'gemini-3-lite', 'gemini-3-thinking'];

async function initGemini(model: string = 'gemini-3-flash') {
  const targetModel = ALLOWED_MODELS.includes(model) ? model : 'gemini-3-flash';

  if (!geminiClient) {
    const cookie = process.env.GEMINI_SECURE_1PSID;
    geminiClient = cookie ? new Gemini({ secure_1psid: cookie }) : new Gemini();
    await geminiClient.init();
  }

  // Buat chat session baru hanya jika model berubah atau session belum ada
  if (!currentChatSession || activeModel !== targetModel) {
    activeModel = targetModel;
    currentChatSession = geminiClient.newChat({ model: activeModel });
  }
}

// Gunakan check anti-spam sebelum masuk ke route
app.use(checkBlockList);

// Endpoint utama untuk chat (mendukung GET dan POST)
app.all('/api/gemini', apiLimiter, async (req, res) => {
  try {
    const prompt = req.body.prompt || req.query.q;
    const model = req.body.model || req.query.model;
    
    if (!prompt) {
      return res.status(400).json({ 
        creator: "name_gg", 
        status: false, 
        error: "Prompt is required in JSON body (e.g. { \"prompt\": \"Halo\" }) or as query parameter (e.g. ?q=Halo)" 
      });
    }

    await initGemini(model as string);

    // Periksa apakah extended_thinking harus diaktifkan
    const extended_thinking = activeModel === 'gemini-3-thinking';

    const stream = currentChatSession.generateContentStream({ prompt, extended_thinking });
    let fullText = '';
    
    for await (const chunk of stream) {
        const thoughtDelta = chunk.thoughts_delta || '';
        if (thoughtDelta) {
            fullText += thoughtDelta;
        }

        const delta = chunk.text_delta || '';
        fullText += delta;
    }

    if (!fullText.trim()) {
       throw new Error('Jawaban kosong');
    }

    res.json({
      creator: "name_gg",
      status: true,
      model: activeModel,
      response: fullText.trim()
    });

  } catch (error: any) {
    console.error("Gemini Error:", error);
    // Reset session jika terjadi error (seperti error 1100 atau limit)
    currentChatSession = null; 
    res.status(500).json({
      creator: "name_gg",
      status: false,
      error: error.message || "Internal server error"
    });
  }
});

// Endpoint untuk mendapatkan proxy yang valid
app.get('/api/proxy', async (req, res) => {
  try {
    const proxies = await scrapeAndCheckProxies(1);
    res.json({
      creator: "name_gg",
      status: true,
      data: proxies.length > 0 ? proxies[0] : null
    });
  } catch (error: any) {
    console.error("Proxy Scraper Error:", error);
    res.status(500).json({
      creator: "name_gg",
      status: false,
      error: error.message || "Gagal mendapatkan proxy"
    });
  }
});

// Endpoint untuk lirik
app.all('/api/lirik', async (req, res) => {
  const title = req.body.title || req.query.q || req.query.title;
  const artist = req.body.artist || req.query.artist;
  
  if (!title) return res.status(400).json({ creator: "name_gg", status: false, error: "Title or 'q' is required" });

  try {
    // Clean title and artist
    let cleanTitle = (title as string).replace(/\([^)]*\)/g, '').replace(/\[[^\]]*\]/g, '').trim();
    let cleanArtist = artist ? (artist as string).replace(/VEVO|Topic|- Topic|Official|Music|Video|Audio/gi, '').trim() : '';

    // Handle "Title - Artist" format
    if (cleanTitle.includes(' - ')) {
       const parts = cleanTitle.split(' - ');
       if (parts.length >= 2) {
          cleanArtist = parts[0].trim();
          cleanTitle = parts.slice(1).join(' - ').trim();
       }
    }

    // Try multiple search strategies
    let lyrics = null;
    let isSynced = false;

    // Strategy 1: Direct lookup with title and artist
    const directUrl = new URL("https://lrclib.net/api/get");
    directUrl.searchParams.append("track_name", cleanTitle);
    if (cleanArtist) directUrl.searchParams.append("artist_name", cleanArtist);

    let response = await axios.get(directUrl.toString(), {
      headers: { "User-Agent": "name-music v1.0" },
      validateStatus: () => true,
      timeout: 10000
    });

    if (response.status === 200 && response.data) {
      lyrics = response.data.plainLyrics || response.data.syncedLyrics;
      isSynced = !!response.data.syncedLyrics;
    }

    // Strategy 2: Search with combined query
    if (!lyrics) {
      const searchUrl = new URL("https://lrclib.net/api/search");
      const searchQuery = `${cleanArtist || ''} ${cleanTitle}`.trim();
      searchUrl.searchParams.append("q", searchQuery);
      
      response = await axios.get(searchUrl.toString(), {
        headers: { "User-Agent": "name-music v1.0" },
        validateStatus: () => true,
        timeout: 10000
      });

      if (response.status === 200 && Array.isArray(response.data) && response.data.length > 0) {
        const bestMatch = response.data[0];
        lyrics = bestMatch.plainLyrics || bestMatch.syncedLyrics;
        isSynced = !!bestMatch.syncedLyrics;
      }
    }

    // Strategy 3: Search with aggressive cleaning
    if (!lyrics) {
      const superClean = cleanTitle
        .replace(/official|video|lyrics|audio|music|hq|hd|4k|remix|cover|instrumental|acoustic|live|performance/gi, '')
        .replace(/[-_()\[\]]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      
      const searchUrl = new URL("https://lrclib.net/api/search");
      searchUrl.searchParams.append("q", superClean);
      
      response = await axios.get(searchUrl.toString(), {
        headers: { "User-Agent": "name-music v1.0" },
        validateStatus: () => true,
        timeout: 10000
      });

      if (response.status === 200 && Array.isArray(response.data) && response.data.length > 0) {
        const bestMatch = response.data[0];
        lyrics = bestMatch.plainLyrics || bestMatch.syncedLyrics;
        isSynced = !!bestMatch.syncedLyrics;
      }
    }

    // Strategy 4: Try alternative API (AZLyrics via scraping)
    if (!lyrics) {
      try {
        const searchQuery = encodeURIComponent(`${cleanArtist || ''} ${cleanTitle}`.trim());
        const azUrl = `https://search.azlyrics.com/search.php?q=${searchQuery}`;
        
        const azResponse = await axios.get(azUrl, {
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
          timeout: 10000
        });

        // Extract first result link
        const linkMatch = azResponse.data.match(/<a href="([^"]+)"[^>]*>\s*<b>/i);
        if (linkMatch) {
          const lyricsPage = await axios.get(linkMatch[1], {
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
            timeout: 10000
          });
          
          // Extract lyrics from div
          const lyricsMatch = lyricsPage.data.match(/<div[^>]*class="[^"]*lyrics[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
          if (lyricsMatch) {
            lyrics = lyricsMatch[1]
              .replace(/<br\s*\/?>/gi, '\n')
              .replace(/<[^>]+>/g, '')
              .replace(/&quot;/g, '"')
              .replace(/&amp;/g, '&')
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>')
              .trim();
          }
        }
      } catch (e) {
        console.log("AZLyrics fallback failed");
      }
    }

    if (lyrics) {
      return res.json({ 
        creator: "name_gg",
        status: true, 
        lyrics: lyrics,
        isSynced: isSynced,
        source: isSynced ? 'synced' : 'plain',
        fullLyrics: lyrics
      });
    } else {
      return res.json({ 
        creator: "name_gg",
        status: false, 
        lyrics: "Lyrics are currently unavailable for this track.",
        isSynced: false
      });
    }
  } catch (err: any) {
    console.error("[LYRICS] Error:", err.message);
    return res.status(500).json({ 
      creator: "name_gg",
      status: false, 
      error: "Could not fetch lyrics. Please try again later." 
    });
  }
});

// Helper function
function calculateEngagement(subscribers: string, views: string): number {
  const subs = parseInt(subscribers.replace(/,/g, '')) || 0;
  const view = parseInt(views.replace(/,/g, '')) || 0;
  if (subs === 0) return 0;
  return parseFloat(((view / subs) * 100).toFixed(2));
}

// Endpoint untuk YT Stalk
app.all('/api/yt-stalk', async (req, res) => {
  const username = req.body.username || req.query.q || req.query.username;
  if (!username) return res.status(400).json({ 
    creator: "name_gg",
    status: false, 
    error: "Username or 'q' is required" 
  });

  try {
    // Parallel fetch from multiple sources
    const [youtubeData, socialData, musicData] = await Promise.allSettled([
      // YouTube channel info
      axios.get(`https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&forHandle=${username}&key=${process.env.YOUTUBE_API_KEY || ''}`),
      
      // Music stats (if available)
      axios.get(`https://name-yt-ten.vercel.app/api/stalk?username=${encodeURIComponent(username as string)}`),
      
      // Social media presence (simplified)
      axios.get(`https://api.socialblade.com/youtube/artist/${username}`).catch(() => ({ data: null }))
    ]);

    const result: any = {
      username: username,
      displayName: username,
      profileUrl: `https://youtube.com/@${username}`
    };

    // Process YouTube data
    if (youtubeData.status === 'fulfilled' && youtubeData.value.data?.items?.[0]) {
      const channel = youtubeData.value.data.items[0];
      result.displayName = channel.snippet?.title || username;
      result.description = channel.snippet?.description || '';
      result.thumbnail = channel.snippet?.thumbnails?.high?.url || 
                         channel.snippet?.thumbnails?.default?.url || 
                         `https://yt3.ggpht.com/ytc/APkrFKa6XLaT4lmJ3T6K6S7XmJzZ8hLxQyL9vW5n4Q=s900-c-k-c0x00ffffff-no-rj`;
      result.subscribers = channel.statistics?.subscriberCount || '0';
      result.videos = channel.statistics?.videoCount || '0';
      result.views = channel.statistics?.viewCount || '0';
      result.channelId = channel.id;
    }

    // Process music data
    if (musicData.status === 'fulfilled' && musicData.value?.data) {
      const music = musicData.value.data;
      result.music = {
        tracks: music.tracks || [],
        albums: music.albums || [],
        popularSongs: music.popularSongs || [],
        monthlyListeners: music.monthlyListeners || '0'
      };
    }

    // Process social data
    if (socialData.status === 'fulfilled' && socialData.value?.data) {
      result.social = socialData.value.data;
    }

    // Add derived stats
    result.lastUpdated = new Date().toISOString();
    result.stats = {
      subscriberCount: result.subscribers || '0',
      videoCount: result.videos || '0',
      viewCount: result.views || '0',
      engagementRate: calculateEngagement(result.subscribers || '0', result.views || '0')
    };

    return res.json({
      creator: "name_gg",
      status: true,
      data: result
    });

  } catch (err: any) {
    console.error("[STALKER] Error:", err.message);
    
    // Return basic info on error
    return res.json({
      creator: "name_gg",
      status: true,
      data: {
        username: username,
        displayName: username,
        profileUrl: `https://youtube.com/@${username}`,
        thumbnail: `https://yt3.ggpht.com/ytc/APkrFKa6XLaT4lmJ3T6K6S7XmJzZ8hLxQyL9vW5n4Q=s900-c-k-c0x00ffffff-no-rj`,
        error: "Could not fetch full details",
        lastUpdated: new Date().toISOString()
      }
    });
  }
});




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

// Endpoint fallback untuk cek status



app.get('/', (req, res) => {
    res.send('');
});

export default app;
