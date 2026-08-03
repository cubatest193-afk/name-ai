const axios = require('axios');
async function getLyrics() {
  const url = `https://lrclib.net/api/search?q=shape%20of%20you`;
  const res = await axios.get(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (res.data && res.data.length > 0) {
    console.log(res.data[0]);
  }
}
getLyrics();
