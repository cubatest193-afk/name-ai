const axios = require('axios');

async function test() {
  try {
    const title = "shape of you";
    const res = await axios.get(`https://some-random-api.com/lyrics?title=${encodeURIComponent(title)}`);
    console.log(res.data);
  } catch (e) {
    console.log("some-random-api error:", e.response?.status, e.message);
  }
  
  try {
    const res2 = await axios.get(`https://api.popcat.xyz/lyrics?song=${encodeURIComponent(title)}`);
    console.log("popcat lyrics:", res2.data.lyrics.substring(0, 50));
  } catch (e) {
    console.log("popcat error:", e.response?.status, e.message);
  }
}
test();
