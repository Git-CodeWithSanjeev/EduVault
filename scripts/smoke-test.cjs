const http = require('http');

const HOST = process.env.SMOKE_HOST || 'localhost';
const PORT = Number(process.env.SMOKE_PORT || 3000);

function request(path, { method = 'GET', body = null, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body == null ? null : Buffer.from(body);
    const req = http.request(
      {
        hostname: HOST,
        port: PORT,
        path,
        method,
        headers: {
          Accept: '*/*',
          ...(payload
            ? { 'Content-Type': 'application/json', 'Content-Length': payload.length }
            : {}),
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            type: res.headers['content-type'] || '',
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

(async () => {
  const health = await request('/api/health');
  assert(health.status === 200 && health.body.includes('"status":"ok"'), `health failed: ${health.status} ${health.body}`);

  const authStatus = await request('/api/auth/status');
  assert(authStatus.status === 200 && authStatus.body.includes('"status":"ok"'), `auth status failed: ${authStatus.status} ${authStatus.body}`);

  const redisStatus = await request('/api/redis/status');
  assert(redisStatus.status === 200 && /"ready":(true|false)/.test(redisStatus.body), `redis status failed: ${redisStatus.status}`);
  assert(!/redis(s)?:\/\//i.test(redisStatus.body), 'redis status leaked a connection URL');
  if (process.env.SMOKE_REQUIRE_REDIS !== '0') {
    assert(redisStatus.body.includes('"ready":true'), `redis expected ready:true, got ${redisStatus.body}`);
  }

  const youtubeBad = await request('/api/youtube/feed?playlist_id=bad');
  assert(youtubeBad.status === 400, `youtube invalid id expected 400, got ${youtubeBad.status}`);

  const youtubeFeed = await request('/api/youtube/feed?playlist_id=PLjxrf2q8roU23XGwz3Km7sQZFTdB996iG');
  assert(youtubeFeed.status === 200, `youtube feed expected 200, got ${youtubeFeed.status}`);
  assert(youtubeFeed.body.includes('yt:videoId') || youtubeFeed.body.includes('<entry>'), 'youtube feed missing entries');

  const login = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'nobody-does-not-exist@example.com', password: 'WrongPassword1!' }),
  });
  assert(login.status === 401, `unknown login expected 401, got ${login.status}`);
  assert(login.body.includes('Invalid email or password'), 'login error was not generic');

  const contribute = await request('/api/contribute', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  assert(contribute.status === 400, `empty contribute expected 400, got ${contribute.status}`);

  const blockedPdf = await request(`/api/pdf?url=${encodeURIComponent('https://example.com/book.pdf')}`);
  assert(blockedPdf.status === 403, `unapproved PDF host expected 403, got ${blockedPdf.status}`);

  const blockedR2 = await request(`/api/pdf?url=${encodeURIComponent('https://unrelated-bucket.r2.dev/x.pdf')}`);
  assert(blockedR2.status === 403, `unrelated R2 host expected 403, got ${blockedR2.status}`);

  const blockedHttp = await request(`/api/pdf?url=${encodeURIComponent('http://ncert.nic.in/textbook/pdf/jemh101.pdf')}`);
  assert(blockedHttp.status === 403, `HTTP PDF URL expected 403, got ${blockedHttp.status}`);

  const youtubeViaPdf = await request(
    `/api/pdf?url=${encodeURIComponent('https://www.youtube.com/feeds/videos.xml?playlist_id=PLjxrf2q8roU23XGwz3Km7sQZFTdB996iG')}`
  );
  assert(youtubeViaPdf.status === 403, `YouTube URL through PDF proxy expected 403, got ${youtubeViaPdf.status}`);

  const adminMe = await request('/api/admin/me');
  assert(adminMe.status === 401, `unauthenticated admin me expected 401, got ${adminMe.status}`);

  const adminCreds = await request('/api/admin/credentials');
  assert(adminCreds.status === 401, `unauthenticated admin credentials expected 401, got ${adminCreds.status}`);

  const resource = await request('/resource/ncert-fess2');
  assert(resource.status === 200, `resource page expected 200, got ${resource.status}`);
  assert(/<title>[^<]+<\/title>/.test(resource.body), 'resource page missing title');

  console.log('smoke ok');
})().catch((err) => {
  console.error('smoke failed:', err.message || err);
  process.exit(1);
});
