const http = require('http');

const endpoints = [
  { path: '/api/gemini?q=hello', method: 'GET' },
  { path: '/api/proxy?url=https://httpbin.org/get', method: 'GET' },
  { path: '/api/lirik?q=hello', method: 'GET' },
  { path: '/api/yt-stalk?username=pewdiepie', method: 'GET' },
  { path: '/api/pantun', method: 'GET' },
  { path: '/api/teka-teki', method: 'GET' },
  { path: '/api/kata-hari-ini', method: 'GET' },
  { path: '/api/ff-stalk?uid=12345678', method: 'GET' },
  { path: '/api/unsensor-ai?q=hello', method: 'GET' },
  { path: '/api/status', method: 'GET' }
];

async function testAll() {
  for (const ep of endpoints) {
    await new Promise((resolve) => {
      http.get(`http://localhost:3000${ep.path}`, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          console.log(`[${res.statusCode}] ${ep.path} -> ${data.substring(0, 50)}...`);
          resolve();
        });
      }).on('error', (err) => {
        console.log(`[ERROR] ${ep.path} -> ${err.message}`);
        resolve();
      });
    });
  }
}
testAll();
