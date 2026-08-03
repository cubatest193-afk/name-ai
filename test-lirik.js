const axios = require('axios');

async function test() {
  const cleanTitle = "shape of you";
  const cleanArtist = "ed sheeran";

  let lyrics = null;
  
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
  }
  
  console.log("Direct length:", lyrics ? lyrics.length : 0);
  
  // Strategy 4 (AZLyrics)
  if (true) {
    const searchQuery = encodeURIComponent(`${cleanArtist || ''} ${cleanTitle}`.trim());
    const azUrl = `https://search.azlyrics.com/search.php?q=${searchQuery}`;
    try {
      const azResponse = await axios.get(azUrl, {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
        timeout: 10000
      });
      // Extract first result link
      const linkMatch = azResponse.data.match(/<a href="([^"]+)"[^>]*>\s*<b>/i);
      console.log("AZ match:", linkMatch ? linkMatch[1] : null);
    } catch (e) {
      console.log("AZ Error:", e.message);
    }
  }
}
test();
