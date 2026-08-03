import axios from 'axios';

export async function checkFreeFireUID(uid: string) {
  const url = 'https://api.freefirestalker.my.id/';
  
  const headers = {
    'accept': '*/*',
    'accept-language': 'id-ID,id;q=0.8',
    'origin': 'https://www.freefirestalker.my.id',
    'referer': 'https://www.freefirestalker.my.id/',
    'user-agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
    'sec-ch-ua': '"Quetta";v="143", "Chromium";v="143", "Not A(Brand";v="24"',
    'sec-ch-ua-mobile': '?1',
    'sec-ch-ua-platform': '"Android"',
    'sec-fetch-dest': 'empty',
    'sec-fetch-mode': 'cors',
    'sec-fetch-site': 'same-site'
  };

  try {
    const response = await axios.get(url, {
      params: {
        action: 'checkUID',
        uid: uid
      },
      headers: headers
    });

    return response.data;
  } catch (error: any) {
    if (error.response) {
      return error.response.data;
    } else {
      return null;
    }
  }
}
