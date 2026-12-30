const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { Pool } = require('pg');
const Sync = require('./sync.js');

const { DATABASE_URL, ADMIN_PASSWORD, PORT = 8080 } = process.env;
const shared = Boolean(DATABASE_URL && ADMIN_PASSWORD);
const pool = shared ? new Pool({ connectionString: DATABASE_URL, max: 5 }) : null;
if (pool) pool.on('error', e => console.error('Database connection lost:', e.message));

let ready;
const init = () => ready ||= (async () => {
  await pool.query('CREATE TABLE IF NOT EXISTS app_state (id int PRIMARY KEY, version bigint NOT NULL, doc jsonb NOT NULL)');
  await pool.query('CREATE TABLE IF NOT EXISTS app_meta (key text PRIMARY KEY, value text NOT NULL)');
  await pool.query("INSERT INTO app_state VALUES (1, 0, '{}') ON CONFLICT DO NOTHING");
  await pool.query("INSERT INTO app_meta VALUES ('secret', $1) ON CONFLICT DO NOTHING", [crypto.randomBytes(32).toString('hex')]);
})().catch(e => { ready = null; throw e; });

const meta = async key => (await pool.query('SELECT value FROM app_meta WHERE key = $1', [key])).rows[0]?.value;
const scrypt = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
const same = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());
/* A password changed in the app replaces ADMIN_PASSWORD. */
async function passwordOk(pw) {
  const stored = await meta('password');
  if (!stored) return same(pw, ADMIN_PASSWORD);
  const [salt, hash] = stored.split(':');
  return same(scrypt(pw, salt), hash);
}
/* Signed with the current password, so changing it signs out other devices. */
async function sign(expires) {
  const key = (await meta('secret')) + ((await meta('password')) || ADMIN_PASSWORD);
  return `${expires}.${crypto.createHmac('sha256', key).update(String(expires)).digest('hex')}`;
}
async function signedIn(req) {
  const token = /(?:^|;\s*)emc=([^;]+)/.exec(req.headers.cookie || '')?.[1];
  if (!token) return false;
  const expires = Number(token.split('.')[0]);
  return expires > Date.now() && same(token, await sign(expires));
}
async function cookie(req, res) {
  const maxAge = 60 * 60 * 24 * 7;
  /* None + Partitioned lets sign-in work inside an embedded preview. Writes only
     accept JSON, which another site cannot send without permission. */
  const scope = req.headers['x-forwarded-proto'] === 'https' ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax';
  res.setHeader('Set-Cookie', `emc=${await sign(Date.now() + maxAge * 1000)}; HttpOnly; ${scope}; Path=/; Max-Age=${maxAge}`);
}

function send(req, res, status, body, type = 'application/json', cache = 'no-store') {
  let data = Buffer.isBuffer(body) ? body : Buffer.from(type === 'application/json' ? JSON.stringify(body) : body);
  const headers = { 'Content-Type': type, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "frame-ancestors 'self' https://railway.com" };
  if (data.length > 1024 && !/^image\//.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    data = zlib.gzipSync(data);
    headers['Content-Encoding'] = 'gzip';
  }
  res.writeHead(status, headers);
  res.end(data);
}
async function readJson(req) {
  if (!/^application\/json/.test(req.headers['content-type'] || '')) throw Object.assign(new Error('Expected JSON'), { status: 415 });
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 20 * 1024 * 1024) throw Object.assign(new Error('Too large'), { status: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks)); }
  catch { throw Object.assign(new Error('Invalid JSON'), { status: 400 }); }
}

const failures = new Map();
async function api(req, res, url) {
  if (url.pathname === '/api/session') {
    if (!shared) return send(req, res, 200, { shared: false, missing: [!DATABASE_URL && 'DATABASE_URL', !ADMIN_PASSWORD && 'ADMIN_PASSWORD'].filter(Boolean) });
    await init();
    return send(req, res, 200, { shared: true, signedIn: await signedIn(req) });
  }
  if (!shared) return send(req, res, 404, { error: 'Shared records are not set up' });
  await init();

  if (url.pathname === '/api/login' && req.method === 'POST') {
    const ip = String(req.headers['x-real-ip'] || req.socket.remoteAddress);
    const f = failures.get(ip);
    if (f && f.count >= 10 && Date.now() - f.at < 15 * 60 * 1000) return send(req, res, 429, { error: 'Too many attempts. Wait 15 minutes.' });
    const { username, password } = await readJson(req);
    if (username !== 'Exceladmin' || !(await passwordOk(String(password || '')))) {
      failures.set(ip, { count: f && Date.now() - f.at < 15 * 60 * 1000 ? f.count + 1 : 1, at: Date.now() });
      return send(req, res, 401, { error: 'Wrong username or password.' });
    }
    failures.delete(ip);
    await cookie(req, res);
    return send(req, res, 200, {});
  }
  if (url.pathname === '/api/logout' && req.method === 'POST') {
    res.setHeader('Set-Cookie', 'emc=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
    return send(req, res, 200, {});
  }
  if (!(await signedIn(req))) return send(req, res, 401, { error: 'Please sign in again.' });

  if (url.pathname === '/api/password' && req.method === 'POST') {
    const { current, next } = await readJson(req);
    if (!(await passwordOk(String(current || '')))) return send(req, res, 403, { error: 'Current password is wrong.' });
    if (String(next || '').length < 8) return send(req, res, 400, { error: 'Use at least 8 characters.' });
    const salt = crypto.randomBytes(16).toString('hex');
    await pool.query("INSERT INTO app_meta VALUES ('password', $1) ON CONFLICT (key) DO UPDATE SET value = $1", [`${salt}:${scrypt(String(next), salt)}`]);
    await cookie(req, res);
    return send(req, res, 200, {});
  }
  if (url.pathname === '/api/data' && req.method === 'GET') {
    const { rows: [{ version }] } = await pool.query('SELECT version FROM app_state WHERE id = 1');
    if (url.searchParams.get('v') === version) return send(req, res, 200, { version });
    const { rows: [row] } = await pool.query('SELECT version, doc FROM app_state WHERE id = 1');
    return send(req, res, 200, row);
  }
  if (url.pathname === '/api/data' && req.method === 'POST') {
    const { ops } = await readJson(req);
    if (!Array.isArray(ops)) return send(req, res, 400, { error: 'Invalid change' });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows: [row] } = await client.query('SELECT doc FROM app_state WHERE id = 1 FOR UPDATE');
      let doc;
      try { doc = Sync.apply(row.doc, ops); }
      catch { throw Object.assign(new Error('Invalid change'), { status: 400 }); }
      const { rows: [saved] } = await client.query('UPDATE app_state SET doc = $1, version = version + 1 WHERE id = 1 RETURNING version, doc', [JSON.stringify(doc)]);
      await client.query('COMMIT');
      return send(req, res, 200, saved);
    } catch (e) {
      await client.query('ROLLBACK').catch(() => {});
      throw e;
    } finally {
      client.release();
    }
  }
  return send(req, res, 404, { error: 'Not found' });
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp' };
const PUBLIC = new Set(['/index.html', '/sync.js', '/excel-montessori-logo.png', '/login-background.webp', '/logo.webp']);
function file(req, res, url) {
  const name = url.pathname === '/' ? '/index.html' : url.pathname;
  if (!PUBLIC.has(name) && !/^\/vendor\/[\w.-]+\.m?js$/.test(name)) return send(req, res, 404, 'Not found', 'text/plain');
  fs.readFile(path.join(__dirname, name), (err, data) => err
    ? send(req, res, 404, 'Not found', 'text/plain')
    : send(req, res, 200, data, TYPES[path.extname(name)], 'no-cache'));
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) await api(req, res, url);
    else file(req, res, url);
  } catch (e) {
    if (!e.status) console.error(e);
    send(req, res, e.status || 503, { error: e.status ? e.message : 'The records database is unavailable. Try again shortly.' });
  }
}).listen(PORT, '0.0.0.0', () => console.log(`Listening on ${PORT}. Shared records: ${shared ? 'on' : 'off'}`));
