import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import worker from '../dist/server/index.js';

const pin = process.env.MOCHI_PIN;
const pepper = process.env.MOCHI_PEPPER;
if (!pin || !pepper || pepper.length < 48) throw Error('Configure MOCHI_PIN and a persistent MOCHI_PEPPER secret.');
const hostname = process.env.RAILWAY_PUBLIC_DOMAIN;
const origin = new URL(process.env.MOCHI_ORIGIN || (hostname ? 'https://' + hostname : 'http://127.0.0.1:8080')).origin;
const data = process.env.MOCHI_DATA_DIR || '/data';
mkdirSync(data, { recursive: true });
const database = new DatabaseSync(join(data, 'mochi.sqlite'));
database.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
if (database.prepare('PRAGMA user_version').get().user_version === 0) {
  database.exec('BEGIN;');
  try {
    database.exec(readFileSync(new URL('../drizzle/0000_mochi_accounts.sql', import.meta.url), 'utf8'));
    database.exec('PRAGMA user_version=1; COMMIT;');
  } catch (error) {
    database.exec('ROLLBACK;');
    throw error;
  }
}

const DB = {
  prepare(query) {
    const statement = database.prepare(query);
    return {
      bind(...params) {
        return {
          first(column) {
            const row = statement.get(...params);
            return column === undefined ? row ?? null : row?.[column] ?? null;
          },
          run() { return { meta: statement.run(...params) }; },
          collect() {
            if (/\bRETURNING\b/i.test(query)) return { results: statement.all(...params) };
            const meta = statement.run(...params);
            return { results: [], meta };
          },
        };
      },
    };
  },
  batch(statements) {
    database.exec('BEGIN;');
    try {
      const results = statements.map((statement) => statement.collect());
      database.exec('COMMIT;');
      return results;
    } catch (error) {
      database.exec('ROLLBACK;');
      throw error;
    }
  },
};
const env = { DB, MOCHI_PIN: pin, MOCHI_PEPPER: pepper };

const handsPrefix = '/assets/mediapipe-hands/';
const handsOrigin = 'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/';
const handsTypes = { js: 'text/javascript; charset=utf-8', wasm: 'application/wasm' };

const server = createServer(async (incoming, outgoing) => {
  try {
    const path = incoming.url;
    if (!path || !path.startsWith('/') || path.startsWith('//')) {
      outgoing.writeHead(400).end();
      return;
    }
    const pathname = path.split('?')[0];
    if (pathname.startsWith(handsPrefix) && ['GET', 'HEAD'].includes(incoming.method)) {
      const name = pathname.slice(handsPrefix.length);
      if (!/^(hands[._][a-z0-9_.]+|hand_landmark_(lite|full)\.tflite)$/.test(name)) {
        outgoing.writeHead(404).end();
        return;
      }
      let bytes;
      try { bytes = readFileSync(new URL('../node_modules/@mediapipe/hands/' + name, import.meta.url)); }
      catch (error) {
        if (error.code !== 'ENOENT') throw error;
        outgoing.writeHead(404).end();
        return;
      }
      outgoing.writeHead(200, {
        'Content-Type': handsTypes[name.split('.').at(-1)] || 'application/octet-stream',
        'Cache-Control': 'public, max-age=86400',
        'Content-Length': bytes.length,
        'X-Content-Type-Options': 'nosniff',
      }).end(incoming.method === 'HEAD' ? undefined : bytes);
      return;
    }
    const headers = new Headers();
    for (const [key, value] of Object.entries(incoming.headers)) {
      if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
    }
    headers.delete('CF-Connecting-IP');
    const proxyIp = process.env.RAILWAY_ENVIRONMENT_ID ? headers.get('X-Real-IP') : null;
    headers.set('CF-Connecting-IP', proxyIp || incoming.socket.remoteAddress || 'unknown');
    const hasBody = incoming.method !== 'GET' && incoming.method !== 'HEAD';
    const options = { method: incoming.method, headers };
    if (hasBody) Object.assign(options, { body: Readable.toWeb(incoming), duplex: 'half' });
    const response = await worker.fetch(new Request(origin + path, options), env);
    for (const [key, value] of response.headers) {
      if (key !== 'set-cookie') outgoing.setHeader(key, value);
    }
    const cookies = response.headers.getSetCookie();
    if (cookies.length) outgoing.setHeader('Set-Cookie', cookies);
    if (response.headers.get('Content-Type')?.startsWith('text/html') && incoming.method !== 'HEAD') {
      const page = (await response.text()).replaceAll(handsOrigin, handsPrefix);
      outgoing.writeHead(response.status).end(page);
      return;
    }
    outgoing.writeHead(response.status);
    if (response.body && incoming.method !== 'HEAD') Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch (error) {
    console.error('Request failed', error);
    if (!outgoing.headersSent) outgoing.writeHead(500);
    outgoing.end();
  }
});

server.listen(Number(process.env.PORT || 8080), '0.0.0.0', () => {
  console.log('Mochi Tree is ready.');
});
