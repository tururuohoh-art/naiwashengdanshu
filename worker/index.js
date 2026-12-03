import { templates } from './templates.js';

const encoder = new TextEncoder();
const gateSeconds = 12 * 60 * 60;
const sessionSeconds = 30 * 24 * 60 * 60;
const emptyScene = Object.freeze({ photos: [], settings: {} });
const choices = {
  mode: ['tree', 'heart', 'scatter', 'nebula', 'vortex', 'gather'],
  pose: ['hang', 'neat', 'stack'],
  mood: ['smirk', 'happy', 'zen'],
  glaze: ['classic', 'matcha', 'cocoa', 'berry'],
  lens: ['0', '1', '2'],
};
const common = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Frame-Options': 'DENY',
};

function answer(body, type, status = 200, extra = {}) {
  return new Response(body, { status, headers: { ...common, 'Content-Type': type, ...extra } });
}
const json = (body, status = 200, headers) => answer(JSON.stringify(body), 'application/json; charset=utf-8', status, headers);
const html = (body, status = 200) => answer(body, 'text/html; charset=utf-8', status);
const failure = (message, status) => json({ error: message }, status);
const currentTime = () => Math.floor(Date.now() / 1000);
const bytesToHex = (bytes) => [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
const randomHex = (length) => bytesToHex(crypto.getRandomValues(new Uint8Array(length)));
const digest = async (value) => bytesToHex(await crypto.subtle.digest('SHA-256', encoder.encode(value)));

function getCookie(request, name) {
  for (const part of (request.headers.get('Cookie') || '').split(';')) {
    const [key, value] = part.trim().split('=');
    if (key === name) return value;
  }
  return '';
}

function cookieHeader(request, name, value, maxAge) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return { 'Set-Cookie': `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}` };
}

async function serverSignature(secret, text) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return bytesToHex(await crypto.subtle.sign('HMAC', key, encoder.encode(text)));
}

function equal(a, b) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) diff |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i);
  return diff === 0;
}

async function unlocked(request, env) {
  const token = getCookie(request, 'mochi_gate');
  if (!/^\d{10}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token)) return false;
  const [expires, nonce, signature] = token.split('.');
  if (Number(expires) <= currentTime()) return false;
  return equal(signature, await serverSignature(env.MOCHI_PEPPER, `gate:${expires}.${nonce}`));
}

async function currentUser(request, env) {
  const token = getCookie(request, 'mochi_session');
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  return env.DB.prepare('SELECT username FROM sessions WHERE token_hash = ? AND expires_at > ?')
    .bind(await digest(token), currentTime()).first('username');
}

async function passwordHash(env, username, password, salt) {
  const peppered = await serverSignature(env.MOCHI_PEPPER, `account:${username}:${password}`);
  const base = await crypto.subtle.importKey('raw', encoder.encode(peppered), 'PBKDF2', false, ['deriveBits']);
  const hash = await crypto.subtle.deriveBits({
    name: 'PBKDF2', salt: encoder.encode(salt), iterations: 100_000, hash: 'SHA-256',
  }, base, 256);
  return bytesToHex(hash);
}

async function limited(env, group, request, subject, limit, seconds) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const scope = await digest(`${group}:${ip}:${subject}`);
  const now = currentTime();
  const count = await env.DB.prepare(`
    INSERT INTO request_limits (scope, expires_at, count) VALUES (?, ?, 1)
    ON CONFLICT(scope) DO UPDATE SET
      count = CASE WHEN expires_at <= ? THEN 1 ELSE MIN(count + 1, ?) END,
      expires_at = CASE WHEN expires_at <= ? THEN excluded.expires_at ELSE expires_at END
    RETURNING count
  `).bind(scope, now + seconds, now, limit + 1, now).first('count');
  return count > limit;
}

async function readJson(request, maxBytes = 4096) {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) throw failure('请求格式错误。', 415);
  if (Number(request.headers.get('Content-Length')) > maxBytes) throw failure('照片太大，请缩小后重试。', 413);
  const reader = request.body?.getReader();
  if (!reader) throw failure('请求内容为空。', 400);
  const chunks = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > maxBytes) {
      await reader.cancel();
      throw failure('照片太大，请缩小后重试。', 413);
    }
    chunks.push(value);
  }
  const data = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    data.set(chunk, offset);
    offset += chunk.length;
  }
  try { return JSON.parse(new TextDecoder().decode(data)); }
  catch { throw failure('请求格式错误。', 400); }
}

function cleanScene(input) {
  if (!Array.isArray(input?.photos) || input.photos.length > 8) throw failure('最多可以保存 8 张照片。', 400);
  const validPhoto = (photo) => {
    if (typeof photo !== 'string' || photo.length > 145_000 || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(photo)) return false;
    try { return atob(photo.slice(23)).endsWith('\xff\xd9'); }
    catch { return false; }
  };
  const photos = input.photos.map((photo) => {
    if (!validPhoto(photo)) throw failure('至少有一张照片格式不正确，请重新上传。', 400);
    return photo;
  });
  return { photos, settings: cleanSettings(input.settings) };
}

function cleanSettings(settings) {
  return Object.fromEntries(Object.entries(choices).filter(([key, values]) => values.includes(settings?.[key]))
    .map(([key]) => [key, settings[key]]));
}

function renderScene(mode, username, shareId) {
  const info = JSON.stringify({ mode, username, shareId }).replaceAll('<', '\\u003c');
  return html(templates.scene.replace('__MOCHI_PROFILE__', info));
}

export default {
  async fetch(request, env, ctx) {
    try {
      const { pathname: path, origin } = new URL(request.url);
      const method = request.method;
      if (path === '/assets/entry.js' && method === 'GET') {
        return answer(templates.entryScript, 'text/javascript; charset=utf-8');
      }
      if (!env.MOCHI_PIN || !env.MOCHI_PEPPER || !env.DB) return html('网站正在启动，请稍后再试。', 503);
      if (method !== 'GET' && method !== 'HEAD' && request.headers.get('Origin') !== origin) {
        return failure('请在奶蛙圣诞树网站内操作。', 403);
      }
      if (path === '/api/unlock' && method === 'POST') {
        if (await limited(env, 'site', request, '', 15, 600)) return failure('尝试次数过多，请稍后再试。', 429);
        const { password } = (await readJson(request)) || {};
        if (!equal(typeof password === 'string' ? password : '', env.MOCHI_PIN)) return failure('密码不正确，请重试。', 401);
        const data = `${currentTime() + gateSeconds}.${randomHex(16)}`;
        const signature = await serverSignature(env.MOCHI_PEPPER, 'gate:' + data);
        return json({ ok: true }, 200, cookieHeader(request, 'mochi_gate', data + '.' + signature, gateSeconds));
      }

      const hasGate = await unlocked(request, env);
      if ((method === 'GET' || method === 'HEAD') && path === '/') return html(templates.entry);
      const shareMatch = path.match(/^\/t\/([a-f0-9]{36})$/);
      if (shareMatch && method === 'GET') {
        if (!hasGate) return html(templates.entry);
        const share = await env.DB.prepare('SELECT username FROM shares WHERE id = ?').bind(shareMatch[1]).first();
        return share ? renderScene('shared', share.username, shareMatch[1]) : html(templates.missing, 404);
      }
      if (!hasGate) return path.startsWith('/api/') ? failure('请先输入网站访问密码。', 403) : html(templates.entry);
      if (path === '/guest' && method === 'GET') return renderScene('guest', null, null);
      if (path === '/my-tree' && method === 'GET') {
        const username = await currentUser(request, env);
        return username ? renderScene('account', username, null) : html(templates.entry);
      }
      if (path === '/api/session' && method === 'GET') return json({ unlocked: true, username: await currentUser(request, env) });
      if ((path === '/api/register' || path === '/api/login') && method === 'POST') {
        const data = await readJson(request);
        const username = typeof data?.username === 'string' ? data.username.trim().toLowerCase() : '';
        const password = typeof data?.password === 'string' ? data.password : '';
        if (!/^(?=[a-z0-9]{8}$)(?=.*[a-z])(?=.*\d)/.test(username) || !/^\d{6}$/.test(password)) {
          return failure('账户名须为 8 位英文字母和数字且两者都要有。密码须为 6 位数字。', 400);
        }
        if (await limited(env, 'auth-ip', request, '', 30, 900) || await limited(env, 'auth-account', request, username, 8, 900)) {
          return failure('尝试次数过多，请稍后再试。', 429);
        }
        const registering = path === '/api/register';
        if (registering) {
          const salt = randomHex(16);
          const passwordDigest = await passwordHash(env, username, password, salt);
          const written = await env.DB.prepare('INSERT INTO accounts (username,salt,password_hash,created_at) VALUES (?,?,?,?) ON CONFLICT(username) DO NOTHING')
            .bind(username, salt, passwordDigest, currentTime()).run();
          if (!written.meta.changes) return failure('该账户名已被使用。', 409);
        } else {
          const record = await env.DB.prepare('SELECT salt,password_hash FROM accounts WHERE username = ?').bind(username).first();
          const calculated = await passwordHash(env, username, password, record?.salt || 'unregistered');
          if (!equal(calculated, record?.password_hash || '0'.repeat(64)) || !record) return failure('账户名或密码不正确。', 401);
        }
        const token = randomHex(32);
        await env.DB.prepare('INSERT INTO sessions (token_hash,username,expires_at) VALUES (?,?,?)')
          .bind(await digest(token), username, currentTime() + sessionSeconds).run();
        ctx?.waitUntil?.(Promise.allSettled([
          env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(currentTime()).run(),
          env.DB.prepare('DELETE FROM request_limits WHERE expires_at <= ?').bind(currentTime()).run(),
        ]));
        return json({ username }, 200, cookieHeader(request, 'mochi_session', token, sessionSeconds));
      }
      if (path === '/api/logout' && method === 'POST') {
        const token = getCookie(request, 'mochi_session');
        if (/^[a-f0-9]{64}$/.test(token)) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await digest(token)).run();
        return json({ ok: true }, 200, cookieHeader(request, 'mochi_session', '', 0));
      }
      const sharedApi = path.match(/^\/api\/shared\/([a-f0-9]{36})$/);
      if (sharedApi && method === 'GET') {
        const scene = await env.DB.prepare('SELECT scene FROM shares WHERE id = ?').bind(sharedApi[1]).first('scene');
        return scene ? json(JSON.parse(scene)) : failure('这棵圣诞树的分享链接不存在。', 404);
      }
      if ((path === '/api/tree' && ['GET', 'PUT', 'PATCH'].includes(method)) || (path === '/api/share' && method === 'POST')) {
        const username = await currentUser(request, env);
        if (!username) return failure('请先登录账户。', 401);
        if (method === 'GET') {
          const scene = await env.DB.prepare('SELECT scene FROM trees WHERE username = ?').bind(username).first('scene');
          return json(scene ? JSON.parse(scene) : emptyScene);
        }
        if (method === 'PATCH') {
          if (await limited(env, 'settings', request, username, 150, 300)) return failure('操作过于频繁，请稍后再试。', 429);
          const settings = cleanSettings((await readJson(request))?.settings);
          await env.DB.prepare(`
            INSERT INTO trees (username, scene) VALUES (?, ?)
            ON CONFLICT(username) DO UPDATE SET scene=json_set(trees.scene, '$.settings', json(?))
          `).bind(username, JSON.stringify({ photos: [], settings }), JSON.stringify(settings)).run();
          return json({ saved: true });
        }
        if (await limited(env, 'save', request, username, 45, 300)) return failure('操作过于频繁，请稍后再试。', 429);
        const data = await readJson(request, 1_175_000);
        const scene = JSON.stringify(cleanScene(data));
        const save = env.DB.prepare('INSERT INTO trees (username,scene) VALUES (?,?) ON CONFLICT(username) DO UPDATE SET scene=excluded.scene')
          .bind(username, scene);
        if (path === '/api/tree') {
          if (data.removedPhoto === undefined) {
            await save.run();
          } else {
            const [removedPhoto] = cleanScene({ photos: [data.removedPhoto] }).photos;
            const removeSharedPhoto = env.DB.prepare(`
              UPDATE shares SET scene=json_set(scene, '$.photos', json((
                SELECT json_group_array(value)
                FROM json_each(shares.scene, '$.photos') AS photo
                WHERE photo.key <> COALESCE((
                  SELECT match.key
                  FROM json_each(shares.scene, '$.photos') AS match
                  WHERE match.value = ? LIMIT 1
                ), -1)
              )))
              WHERE username = ?
            `).bind(removedPhoto, username);
            await env.DB.batch([save, removeSharedPhoto]);
          }
          return json({ saved: true });
        }
        const publish = env.DB.prepare('INSERT INTO shares (id,username,scene) VALUES (?,?,?) ON CONFLICT(username) DO UPDATE SET scene=excluded.scene RETURNING id')
          .bind(randomHex(18), username, scene);
        const [, shared] = await env.DB.batch([save, publish]);
        return json({ url: '/t/' + shared.results[0].id });
      }
      return path.startsWith('/api/') ? failure('请求不存在。', 404) : html(templates.missing, 404);
    } catch (error) {
      if (error instanceof Response) return error;
      console.error('Mochi Tree request failed', error);
      return new URL(request.url).pathname.startsWith('/api/') ? failure('暂时无法完成，请稍后重试。', 500) : html('暂时无法加载，请稍后重试。', 500);
    }
  },
};
