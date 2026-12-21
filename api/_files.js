// Where mascot pictures live. Cloudflare R2 when its keys are set in Vercel (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID,
// R2_SECRET_ACCESS_KEY, R2_BUCKET), Pictures saved to R2 are stored as "r2:<path>" and always
// served through /api/mascot, so the bucket stays private.
import crypto from 'node:crypto';

const R2 = () => {
  const e = process.env;
  return e.R2_ACCOUNT_ID && e.R2_ACCESS_KEY_ID && e.R2_SECRET_ACCESS_KEY && e.R2_BUCKET
    ? { host: `${e.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`, bucket: e.R2_BUCKET, id: e.R2_ACCESS_KEY_ID, secret: e.R2_SECRET_ACCESS_KEY } : null;
};
export const filesStore = () => (R2() ? 'r2' : 'none');

const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest();
const enc = p => p.split('/').map(encodeURIComponent).join('/');

// One signed request to R2 (AWS Signature Version 4, region "auto")
async function r2(method, path, body, type, query) {
  const c = R2(), now = new Date(), amz = now.toISOString().replace(/[-:]|\.\d{3}/g, ''), day = amz.slice(0, 8);
  const qs = query ? Object.keys(query).sort().map(k => `${encodeURIComponent(k)}=${encodeURIComponent(query[k])}`).join('&') : '';
  const uri = path ? `/${c.bucket}/${enc(path)}` : `/${c.bucket}`, hash = sha(body || ''), scope = `${day}/auto/s3/aws4_request`;
  const headers = { host: c.host, 'x-amz-content-sha256': hash, 'x-amz-date': amz, ...(type ? { 'content-type': type } : {}) };
  const names = Object.keys(headers).sort(), signed = names.join(';');
  const canon = [method, uri, qs, names.map(n => `${n}:${headers[n]}\n`).join(''), signed, hash].join('\n');
  const toSign = ['AWS4-HMAC-SHA256', amz, scope, sha(canon)].join('\n');
  const key = hmac(hmac(hmac(hmac('AWS4' + c.secret, day), 'auto'), 's3'), 'aws4_request');
  const auth = `AWS4-HMAC-SHA256 Credential=${c.id}/${scope}, SignedHeaders=${signed}, Signature=${crypto.createHmac('sha256', key).update(toSign).digest('hex')}`;
  const { host, ...send } = headers;
  return fetch(`https://${c.host}${uri}${qs ? '?' + qs : ''}`, { method, headers: { ...send, authorization: auth }, body: method === 'PUT' ? body : undefined });
}

// Save a picture. Returns { url } to keep in the mascot's data.
export async function saveFile(path, bytes, type) {
  if (R2()) {
    const r = await r2('PUT', path, bytes, type);
    if (!r.ok) throw new Error('R2 save failed: ' + r.status);
    return { url: 'r2:' + path };
  }
  throw new Error('Picture storage isn’t connected. Add the R2 keys in Vercel.');
}

// Load a saved picture as bytes (or null). `url` is what saveFile returned.
export async function loadFile(url, v) {
  if (!url) return null;
  const r = url.startsWith('r2:') ? await r2('GET', url.slice(3)) : await fetch(v != null ? `${url}?v=${v}` : url, { cache: 'no-store' });
  return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
}

// Delete every picture saved under a folder, e.g. "mascots/<id>/". Returns how many were deleted.
export async function deleteFilesUnder(prefix) {
  if (!R2() || !/^mascots\/[a-z0-9]{6,24}\/$/.test(prefix)) return 0;
  let n = 0, token = '';
  for (let page = 0; page < 20; page++) {
    const r = await r2('GET', '', null, null, { 'list-type': '2', prefix, ...(token ? { 'continuation-token': token } : {}) });
    if (!r.ok) throw new Error('R2 list failed: ' + r.status);
    const xml = await r.text(), keys = [...xml.matchAll(/<Key>([^<]+)<\/Key>/g)].map(m => m[1].replace(/&amp;/g, '&'));
    for (const k of keys) { const d = await r2('DELETE', k); if (d.ok || d.status === 404) n++; }
    const next = xml.match(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/);
    if (!next) break; token = next[1];
  }
  return n;
}
