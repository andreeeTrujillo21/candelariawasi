import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const dataDir = process.env.DATA_DIR || join(root, 'data');
await mkdir(dataDir, { recursive: true });
const db = new DatabaseSync(join(dataDir, 'candelariawasi.sqlite'));
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS stays (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    zone TEXT NOT NULL,
    price REAL NOT NULL CHECK (price > 0),
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    bedrooms INTEGER NOT NULL DEFAULT 1,
    address TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    whatsapp TEXT NOT NULL DEFAULT '',
    sample INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

const initialCount = db.prepare('SELECT COUNT(*) AS count FROM stays').get().count;
if (initialCount === 0) {
  const seed = db.prepare(`INSERT INTO stays
    (title, zone, price, capacity, bedrooms, address, lat, lng, sample)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`);
  [
    ['Casa del Sol', 'Centro histórico', 150, 2, 1, 'A 4 cuadras de la Plaza de Armas', -15.8402, -70.0219],
    ['Habitación Amanecer', 'Bellavista', 95, 2, 1, 'Zona Bellavista · Puno', -15.8350, -70.0144],
    ['Hospedaje Inti', 'Cercado', 220, 4, 2, 'A 8 minutos del centro', -15.8475, -70.0295],
    ['Refugio de los Andes', 'Salcedo', 120, 3, 1, 'Barrio Salcedo · Puno', -15.8628, -70.0194],
  ].forEach(row => seed.run(...row));
}

const selectStays = db.prepare(`SELECT id, title, zone, price, capacity, bedrooms,
  address, lat, lng, whatsapp, sample FROM stays ORDER BY sample DESC, price ASC`);
const insertStay = db.prepare(`INSERT INTO stays
  (title, zone, price, capacity, bedrooms, address, lat, lng, whatsapp)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 16_000) throw new Error('El formulario es demasiado grande.');
  }
  return JSON.parse(raw || '{}');
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(payload));
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (req.method === 'GET' && url.pathname === '/api/stays') {
      sendJson(res, 200, { stays: selectStays.all() });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/estimate') {
      const body = await readBody(req);
      const budget = Number(body.budget);
      const nights = Number(body.nights);
      const guests = Number(body.guests);
      if (![budget, nights, guests].every(Number.isFinite) || budget <= 0 || nights < 1 || guests < 1 || guests > 24) {
        sendJson(res, 400, { error: 'Indica un presupuesto mayor a S/ 0, al menos una noche y de 1 a 24 viajeros.' });
        return;
      }
      const averages = db.prepare('SELECT AVG(price) AS avg, COUNT(*) AS count FROM stays WHERE capacity >= ?')
        .get(Math.min(guests, 4));
      const fallback = db.prepare('SELECT AVG(price) AS avg FROM stays').get();
      const medianEstimate = Math.round((averages.count ? averages.avg : fallback.avg) * nights);
      const perPersonNight = budget / guests / nights;
      const referencePerNight = medianEstimate / nights / guests;
      const ratio = perPersonNight / Math.max(referencePerNight, 1);
      let verdict, eyebrow, description;
      if (ratio < 0.8) {
        verdict = 'barato'; eyebrow = 'Tu presupuesto va bien';
        description = 'Está por debajo de los precios publicados. Revisa hospedajes sencillos o considera una zona cercana.';
      } else if (ratio <= 1.2) {
        verdict = 'normal'; eyebrow = 'Dentro del rango de Puno';
        description = 'Tu presupuesto se acerca a los precios publicados para este viaje.';
      } else {
        verdict = 'exceso'; eyebrow = 'Tienes margen para elegir';
        description = 'Tu presupuesto supera la referencia actual. Puedes comparar más comodidad o guardar un poco para disfrutar la fiesta.';
      }
      sendJson(res, 200, {
        verdict, eyebrow, description, budget, nights, guests,
        reference: medianEstimate,
        perPersonNight: Math.round(perPersonNight),
        sampleCount: averages.count || selectStays.all().length,
      });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/stays') {
      const body = await readBody(req);
      const title = String(body.title || '').trim().slice(0, 80);
      const zone = String(body.zone || '').trim().slice(0, 50);
      const address = String(body.address || '').trim().slice(0, 120);
      const price = Number(body.price);
      const capacity = Number(body.capacity);
      const bedrooms = Number(body.bedrooms || 1);
      const lat = Number(body.lat || -15.8402);
      const lng = Number(body.lng || -70.0219);
      const whatsapp = String(body.whatsapp || '').replace(/\D/g, '').slice(0, 15);
      if (!title || !zone || !address || !Number.isFinite(price) || price <= 0 || price > 100_000 ||
          !Number.isInteger(capacity) || capacity < 1 || capacity > 24 || !Number.isInteger(bedrooms) || bedrooms < 1 ||
          !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -16.5 || lat > -15.2 || lng < -71 || lng > -69) {
        sendJson(res, 400, { error: 'Revisa los datos: precio, capacidad y ubicación deben ser válidos.' });
        return;
      }
      const result = insertStay.run(title, zone, price, capacity, bedrooms, address, lat, lng, whatsapp);
      const stay = db.prepare('SELECT * FROM stays WHERE id = ?').get(Number(result.lastInsertRowid));
      sendJson(res, 201, { stay });
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, 405, { error: 'Método no permitido.' });
      return;
    }
    const requested = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const safePath = normalize(requested).replace(/^([/\\]|\.\.[/\\])+/, '');
    const filePath = join(root, safePath);
    const body = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': mimeTypes[extname(filePath)] || 'application/octet-stream' });
    if (req.method === 'HEAD') res.end(); else res.end(body);
  } catch (error) {
    const notFound = error.code === 'ENOENT';
    if (notFound) sendJson(res, 404, { error: 'No encontramos esa página.' });
    else if (error instanceof SyntaxError) sendJson(res, 400, { error: 'El contenido enviado no es válido.' });
    else if (error.message?.includes('demasiado grande')) sendJson(res, 413, { error: error.message });
    else {
      console.error(error);
      if (!res.headersSent) sendJson(res, 500, { error: 'Ocurrió un error. Intenta de nuevo.' });
      else res.end();
    }
  }
});

const port = Number(process.env.PORT || 8080);
const host = process.env.HOST || '127.0.0.1';
server.listen(port, host, () => console.log(`Candelaria Wasi listo en http://localhost:${port}`));
