import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
// @ts-ignore
import { Gemini } from 'gemini-web-sdk';
import { scrapeAndCheckProxies } from './scraper.js';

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
      data: proxies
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

// Endpoint fallback untuk cek status
app.get('/', (req, res) => {
    res.send('');
});

export default app;
