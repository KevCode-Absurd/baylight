// Serves the site and saves enquiries (with photos) to a local SQLite database.
// Run: node server.mjs   Then open http://127.0.0.1:4180
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(fileURLToPath(import.meta.url)), DATA = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data')), PORT = +process.env.PORT || 4180;
const PUBLIC = /^\/(index\.html|dev\.html|css\/[\w.-]+|js\/[\w.-]+|fonts\/[\w.-]+|img\/[\w./-]+|(?:paths|home)\/[\w./-]+|vendor\/three\/[\w./-]+)$/;
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', woff2: 'font/woff2', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', webp: 'image/webp' };
const MAX = 60 * 1024 * 1024, FIELDS = ['intent', 'type', 'city', 'area', 'size', 'rent', 'parking', 'bays', 'power', 'fitout', 'available', 'notes', 'name', 'phone', 'email'];
await mkdir(path.join(DATA, 'photos'), { recursive: true });
const db = new DatabaseSync(path.join(DATA, 'enquiries.db'));
db.exec(`CREATE TABLE IF NOT EXISTS enquiries (id TEXT PRIMARY KEY, created TEXT NOT NULL, ${FIELDS.map(f => f + ' TEXT').join(', ')});
  CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, enquiry TEXT NOT NULL REFERENCES enquiries(id), original TEXT, file TEXT NOT NULL, bytes INTEGER NOT NULL);`);

// Trust the bytes, not the file name.
const kind = b => b[0] === 0xff && b[1] === 0xd8 ? 'jpg' : b.subarray(1, 4).toString() === 'PNG' ? 'png' : b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' ? 'webp' : null;
const reply = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };

async function save(req, res) {
  if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) return reply(res, 403, { error: 'Open the form from this site.' });
  if (+req.headers['content-length'] > MAX) return reply(res, 413, { error: 'Those photos are over 60 MB together. Send fewer.' });
  const chunks = []; let n = 0; for await (const c of req) { if ((n += c.length) > MAX) return reply(res, 413, { error: 'Those photos are over 60 MB together. Send fewer.' }); chunks.push(c); }
  let form; try { form = await new Response(Buffer.concat(chunks), { headers: { 'content-type': req.headers['content-type'] || '' } }).formData(); } catch { return reply(res, 400, { error: 'The form did not arrive complete. Send it again.' }); }
  const v = Object.fromEntries(FIELDS.map(f => [f, typeof form.get(f) === 'string' ? form.get(f).trim().slice(0, 2000) : '']));
  if (!v.name || !/^\+?[\d\s-]{10,16}$/.test(v.phone)) return reply(res, 422, { error: 'Add your name and a phone number we can call.' });
  const files = []; for (const f of form.getAll('photos').slice(0, 12)) { if (typeof f === 'string' || !f.size) continue; const b = Buffer.from(await f.arrayBuffer()), k = kind(b); if (!k || b.length > 10 * 1024 * 1024) return reply(res, 422, { error: `${f.name} is not a JPG, PNG or WebP under 10 MB.` }); files.push([f.name.slice(0, 200), b, k]); }
  const id = randomUUID(), rows = []; for (const [name, b, k] of files) { const p = randomUUID(); await writeFile(path.join(DATA, 'photos', `${p}.${k}`), b); rows.push([p, id, name, `${p}.${k}`, b.length]); }
  db.exec('BEGIN'); try { db.prepare(`INSERT INTO enquiries (id, created, ${FIELDS.join(', ')}) VALUES (?, ?, ${FIELDS.map(() => '?').join(', ')})`).run(id, new Date().toISOString(), ...FIELDS.map(f => v[f])); const s = db.prepare('INSERT INTO photos VALUES (?, ?, ?, ?, ?)'); rows.forEach(r => s.run(...r)); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
  reply(res, 201, { ok: true, photos: rows.length });
}
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x').pathname;
    if (url === '/api/enquiries') return req.method === 'POST' ? await save(req, res) : req.method === 'HEAD' ? res.writeHead(204).end() : reply(res, 405, { error: 'Not allowed.' });
    const f = url.endsWith('/') ? url + 'index.html' : url;
    if (!PUBLIC.test(f) || f.includes('..')) return reply(res, 404, { error: 'Not found.' });
    const body = await readFile(path.join(ROOT, f)); res.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }); res.end(body);
  } catch (e) { if (e.code !== 'ENOENT') console.error(e); if (!res.headersSent) reply(res, e.code === 'ENOENT' ? 404 : 500, { error: e.code === 'ENOENT' ? 'Not found.' : 'We could not save that. Try again in a minute.' }); }
}).listen(PORT, '127.0.0.1', () => console.log(`http://127.0.0.1:${PORT}`));
