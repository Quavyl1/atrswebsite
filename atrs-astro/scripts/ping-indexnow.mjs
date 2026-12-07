// scripts/ping-indexnow.mjs — Pings Bing, Yandex and IndexNow search engines on publish
const HOST = 'atrseng.co.ke';
const KEY = 'c7f9208a8e1b4b1c93a02e64d7e1f58a';
const URLS = [
  'https://atrseng.co.ke/',
  'https://atrseng.co.ke/services/',
  'https://atrseng.co.ke/services/traffic-impact-assessment/',
  'https://atrseng.co.ke/services/traffic-engineering/',
  'https://atrseng.co.ke/services/road-safety-engineering/',
  'https://atrseng.co.ke/services/mobility-planning/',
  'https://atrseng.co.ke/services/low-emission-transport/',
  'https://atrseng.co.ke/services/data-analytics/',
  'https://atrseng.co.ke/services/awareness/',
  'https://atrseng.co.ke/tools/traffic-impact-assessment-calculator/',
  'https://atrseng.co.ke/projects/',
  'https://atrseng.co.ke/insights/',
  'https://atrseng.co.ke/about/',
  'https://atrseng.co.ke/capability-statement/',
  'https://atrseng.co.ke/contact/',
  'https://atrseng.co.ke/partner/',
];

async function ping() {
  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: HOST,
        key: KEY,
        keyLocation: `https://${HOST}/${KEY}.txt`,
        urlList: URLS,
      }),
    });
    console.log(`IndexNow notified: HTTP ${res.status}`);
  } catch (err) {
    console.warn('IndexNow ping skipped:', err.message);
  }
}

ping();
