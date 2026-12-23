// Pip saved mascots. POST stores a painted mascot (passcode-protected); GET serves it to any website.
//   POST /api/mascot                 { mode, image(base64), mime, face, grid, name, greeting, desc } -> { id }
//   GET  /api/mascot?id=ID           -> mascot JSON (with an image URL that has CORS enabled)
//   GET  /api/mascot?id=ID&img=1     -> the painting itself
import { saveFile, loadFile, filesStore } from './_files.js';
import { whoIs, refuse, readKey, writeKey, readJson, writeJson, storeName, indexMascot, storeConnected } from './_keys.js';
import { sanitize, clean } from './_steps.js';

// No-code moments: "when this happens on my site, do that". Saved on the mascot, read by critter.js.
const MOMENT_NAMES = ['welcome', 'welcome-back', 'first-purchase', 'purchase', 'streak', 'level-up', 'goal', 'milestone', 'empty', 'oops'];
const REACTS = ['typing', 'forms', 'requests', 'problems', 'connection', 'nudges', 'welcome', 'extras'];
function cleanRules(list) {
  const out = [];
  for (const r of Array.isArray(list) ? list.slice(0, 30) : []) {
    const w = r && r.when || {}, t = r && r.then || {}, value = clean(w.value).slice(0, 80);
    if (!['visit', 'click', 'text'].includes(w.type) || !value) continue;
    let then = null;
    if (t.type === 'moment' && MOMENT_NAMES.includes(t.name)) then = { type: 'moment', name: t.name, ...(clean(t.say) ? { say: clean(t.say).slice(0, 70) } : {}), ...(Number.isFinite(Number(t.count)) && t.count !== '' && t.count != null ? { count: Math.max(0, Math.min(100000, Math.round(Number(t.count)))) } : {}) };
    else if (t.type === 'say' && clean(t.text)) then = { type: 'say', text: clean(t.text).slice(0, 70) };
    else if (t.type === 'point' && clean(t.target)) then = { type: 'point', target: clean(t.target).slice(0, 80), text: clean(t.text).slice(0, 70) };
    else if (t.type === 'pose' && /^[a-z0-9-]{1,24}$/.test(String(t.name || ''))) then = { type: 'pose', name: String(t.name), ...(clean(t.say) ? { say: clean(t.say).slice(0, 70) } : {}) };
    else if (t.type === 'play') { const steps = sanitize(t.steps); if (steps.length) then = { type: 'play', steps }; }
    if (!then) continue;
    if (['across', 'left', 'right', 'center'].includes(t.move)) then.move = t.move;   // glide there and back while it happens
    out.push({ id: /^r_[a-z0-9]{4,12}$/.test(r.id) ? r.id : 'r_' + Math.random().toString(36).slice(2, 10), when: { type: w.type, value }, then, once: r.once !== false });
  }
  return out;
}

export const config = { maxDuration: 60 };

const cors = res => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-pip-pass');
};
const ID = /^[a-z0-9]{6,24}$/;
const newId = () => Array.from({ length: 12 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)]).join('');

async function findData(id) {
  return readJson(`mascots/${id}/data.json`);   // always the latest: moments and poses change
}

async function saveAtlas(id, b) {
  const mime = /^image\/(webp|png)$/.test(b.atlasMime) ? b.atlasMime : 'image/webp';
  const v = Date.now().toString(36), blob = await saveFile(`mascots/${id}/atlas-${v}.${mime.split('/')[1]}`, Buffer.from(b.atlas, 'base64'), mime);   // new address per save: never stale
  return { atlasUrl: blob.url, atlasMime: mime, atlasMeta: b.atlasMeta || null, atlasFace: b.atlasFace || null, atlasV: v };
}


// Old paintings were saved as big PNGs (around 2 MB). Serve them as WebP instead, which looks the same with transparency
// and is a fraction of the size. The CDN keeps the result, so this runs once per picture. ?fmt=png still gets PNG.
async function slim(bytes, type, req) {
  if (type !== 'image/png' || req.query.fmt === 'png' || bytes.length < 150000) return [bytes, type];
  try { const sharp = (await import('sharp')).default; return [await sharp(bytes).webp({ quality: 86, alphaQuality: 100, effort: 4 }).toBuffer(), 'image/webp']; }
  catch (e) { return [bytes, type]; }
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  if (filesStore() !== 'r2' || !storeConnected()) { res.status(500).json({ error: 'Mascot storage isn’t connected yet. Add the R2 keys and connect Redis in Vercel.' }); return; }

  try {
    if (req.method === 'POST') {
      const who = await whoIs(req);
      if (refuse(res, who, 'Saving')) return;
      const b = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body) || {};
      if (!b.image || !b.face) { res.status(400).json({ error: 'Missing image or face data.' }); return; }
      const mode = b.mode === 'simple' ? 'simple' : 'sheet';
      const mime = /^image\/(webp|png|jpeg)$/.test(b.mime) ? b.mime : 'image/webp';
      const ext = mime.split('/')[1];
      const id = newId();
      const img = await saveFile(`mascots/${id}/image.${ext}`, Buffer.from(b.image, 'base64'), mime);
      const meta = {
        id, mode, grid: Array.isArray(b.grid) ? b.grid.slice(0, 2).map(Number) : [3, 2], face: b.face,
        name: String(b.name || '').slice(0, 40), greeting: String(b.greeting || '').slice(0, 120), desc: String(b.desc || '').slice(0, 300),
        imageUrl: img.url, mime, created: new Date().toISOString()
      };
      if (b.atlas) Object.assign(meta, await saveAtlas(id, b));
      await writeJson(`mascots/${id}/data.json`, meta);
      await indexMascot(id);
      // remember it on the buyer's key, so "My mascots" can list it on any device
      if (who && who.key) {
        try { const rec = (await readKey(who.key)) || who.rec; rec.mascots = [{ id, name: meta.name, created: meta.created }, ...(rec.mascots || [])].slice(0, 50); await writeKey(who.key, rec); }
        catch (e) {}
      }
      res.json({ id }); return;
    }

    if (req.method === 'PUT' && req.query.pose) {
      // Keep (or remove) a custom pose. Only the key that saved the mascot, or the owner passcode.
      const who = await whoIs(req);
      if (refuse(res, who, 'Saving poses')) return;
      const id = String(req.query.id || '');
      if (!ID.test(id)) { res.status(400).json({ error: 'Unknown mascot id.' }); return; }
      if (!who.owner && !(who.rec.mascots || []).some(m => m.id === id)) { res.status(403).json({ error: 'This mascot was saved with a different key.' }); return; }
      const meta = await findData(id);
      if (!meta) { res.status(404).json({ error: 'Mascot not found.' }); return; }
      const b = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body) || {};
      const name = String(b.name || '').toLowerCase();
      if (!/^[a-z0-9-]{1,24}$/.test(name)) { res.status(400).json({ error: 'Pose names use lowercase letters, numbers and dashes.' }); return; }
      // a pose can stand in for one of the built-in reactions ("use this pose when it points at something")
      const ROLES = ['point', 'thinking', 'success', 'error', 'wave', 'dance', 'sleeping', 'love', 'surprised', 'confused', 'sad', 'cover', 'ok', 'pointdown', 'sign', 'sit', 'hang'];
      if (b.role !== undefined && !b.image && !b.remove) {
        const role = ROLES.includes(b.role) ? b.role : null;
        if (!(meta.poses || []).some(p => p.name === name)) { res.status(404).json({ error: 'No pose with that name.' }); return; }
        meta.poses = (meta.poses || []).map(p => { const q = { ...p }; if (q.name === name) { if (role) q.role = role; else delete q.role; } else if (role && q.role === role) delete q.role; return q; });
        await writeJson(`mascots/${id}/data.json`, meta);
        res.json({ poses: meta.poses.map(p => ({ name: p.name, desc: p.desc, role: p.role || null })) }); return;
      }
      const prevRole = ((meta.poses || []).find(p => p.name === name) || {}).role;
      let poses = (meta.poses || []).filter(p => p.name !== name);
      if (!b.remove) {
        if (!b.image) { res.status(400).json({ error: 'Missing pose image.' }); return; }
        if (poses.length >= 40) { res.status(400).json({ error: 'That’s 40 poses, the most a mascot can have. Remove one first.' }); return; }
        const mime = /^image\/(webp|png)$/.test(b.mime) ? b.mime : 'image/png', pv = Date.now().toString(36);
        const blob = await saveFile(`mascots/${id}/poses/${name}-${pv}.${mime.split('/')[1]}`, Buffer.from(b.image, 'base64'), mime);
        let url2 = null;
        if (b.image2) { const m2 = /^image\/(webp|png)$/.test(b.mime2) ? b.mime2 : 'image/png';
          url2 = (await saveFile(`mascots/${id}/poses/${name}-${pv}-2.${m2.split('/')[1]}`, Buffer.from(b.image2, 'base64'), m2)).url; }
        // frames 3 and 4 of a short move
        const more = [];
        for (const [i, f] of (Array.isArray(b.more) ? b.more.slice(0, 2) : []).entries()) {
          if (!url2 || !f || !f.image) continue; const mf = /^image\/(webp|png)$/.test(f.mime) ? f.mime : 'image/png';
          more.push({ url: (await saveFile(`mascots/${id}/poses/${name}-${pv}-${i + 3}.${mf.split('/')[1]}`, Buffer.from(f.image, 'base64'), mf)).url, mime: mf });
        }
        // a board trick: the board is its own picture, and the trick is done in code
        const TRICKS = ['kickflip', 'ollie', 'shuvit', 'hop'];
        let prop = null; const trick = TRICKS.includes(b.trick) ? b.trick : null;
        if (trick && b.prop && b.prop.image) { const mp = /^image\/(webp|png)$/.test(b.prop.mime) ? b.prop.mime : 'image/png';
          prop = { url: (await saveFile(`mascots/${id}/poses/${name}-${pv}-prop.${mp.split('/')[1]}`, Buffer.from(b.prop.image, 'base64'), mp)).url, mime: mp }; }
        const nf = 1 + (url2 ? 1 : 0) + more.length, air = Array.isArray(b.air) ? b.air.slice(0, nf).map(Boolean) : [];
        poses = [...poses, { name, url: blob.url, mime, ...(Array.isArray(b.box) && b.box.length === 4 && b.box.every(n => typeof n === 'number' && n >= 0 && n <= 1) ? { box: b.box } : {}), ...(url2 ? { url2, mime2: /^image\/(webp|png)$/.test(b.mime2) ? b.mime2 : 'image/png' } : {}), ...(more.length ? { more } : {}), ...(b.once && url2 ? { once: true } : {}), ...(air.some(Boolean) ? { air } : {}), ...(prop ? { prop, trick } : {}), ...(Number(b.pace) >= .5 && Number(b.pace) <= 2.5 && Number(b.pace) !== 1 ? { pace: Number(b.pace) } : {}), desc: String(b.desc || '').slice(0, 200), v: pv, created: new Date().toISOString(), ...(prevRole ? { role: prevRole } : {}) }];
      }
      meta.poses = poses;
      await writeJson(`mascots/${id}/data.json`, meta);
      res.json({ poses: poses.map(p => ({ name: p.name, desc: p.desc })) }); return;
    }

    if (req.method === 'PUT') {
      // Add prepared poses to a mascot saved before they existed.
      if (refuse(res, await whoIs(req), 'Updating')) return;
      const id = String(req.query.id || '');
      if (!ID.test(id)) { res.status(400).json({ error: 'Unknown mascot id.' }); return; }
      const meta = await findData(id);
      if (!meta) { res.status(404).json({ error: 'Mascot not found.' }); return; }
      const b = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body) || {};
      if (req.query.lean) {
        // the lean-out pose for framed headers (peer attribute)
        const who = await whoIs(req);
        if (!who.owner && !(who.rec.mascots || []).some(m => m.id === id)) { res.status(403).json({ error: 'This mascot was saved with a different key.' }); return; }
        if (!b.image) { res.status(400).json({ error: 'Missing image.' }); return; }
        const mime = /^image\/(webp|png)$/.test(b.mime) ? b.mime : 'image/png', v = Date.now().toString(36);
        const f = await saveFile(`mascots/${id}/lean-${v}.${mime.split('/')[1]}`, Buffer.from(b.image, 'base64'), mime);
        meta.lean = { url: f.url, mime, v };
        await writeJson(`mascots/${id}/data.json`, meta);
        res.json({ id, lean: true }); return;
      }
      if (!b.atlas) { res.status(400).json({ error: 'Missing prepared poses.' }); return; }
      if (req.query.close) {
        // the close-up sheet for framing="face" / "head", kept next to the main poses
        const who = await whoIs(req);
        if (!who.owner && !(who.rec.mascots || []).some(m => m.id === id)) { res.status(403).json({ error: 'This mascot was saved with a different key.' }); return; }
        const a = await saveAtlas(id + '/close', b);
        meta.close = { url: a.atlasUrl, mime: a.atlasMime, meta: a.atlasMeta, face: a.atlasFace, v: a.atlasV };
        await writeJson(`mascots/${id}/data.json`, meta);
        res.json({ id, close: true }); return;
      }
      Object.assign(meta, await saveAtlas(id, b));
      await writeJson(`mascots/${id}/data.json`, meta);
      res.json({ id, atlas: true }); return;
    }

    if (req.method === 'PATCH') {
      // Save the no-code moments. Only the key that saved the mascot (or the owner passcode) can change them.
      const who = await whoIs(req);
      if (refuse(res, who, 'Changing moments')) return;
      const id = String(req.query.id || '');
      if (!ID.test(id)) { res.status(400).json({ error: 'Unknown mascot id.' }); return; }
      if (!who.owner && !(who.rec.mascots || []).some(m => m.id === id)) { res.status(403).json({ error: 'This mascot was saved with a different key.' }); return; }
      const meta = await findData(id);
      if (!meta) { res.status(404).json({ error: 'Mascot not found.' }); return; }
      const b = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body) || {};
      if ('rules' in b) meta.rules = cleanRules(b.rules);
      // Autopilot switches from the My mascot page. null = everything on (the default).
      if ('reacts' in b) meta.reacts = Array.isArray(b.reacts) ? [...new Set(b.reacts.map(String).filter(k => REACTS.includes(k)))] : null;
      await writeJson(`mascots/${id}/data.json`, meta);
      res.json({ rules: meta.rules || [], reacts: meta.reacts ?? null }); return;
    }

    if (req.method === 'GET') {
      const id = String(req.query.id || '');
      if (!ID.test(id)) { res.status(400).json({ error: 'Unknown mascot id.' }); return; }
      const meta = await findData(id);
      if (!meta) { res.status(404).json({ error: 'Mascot not found.' }); return; }
      // ?where=1: which store each picture lives in (r2 or blob). Just the store names, no addresses.
      if (req.query.where) {
        const k = u => !u ? null : String(u).startsWith('r2:') ? 'r2' : /vercel-storage\.com/.test(String(u)) ? 'blob' : 'other';
        const list = [k(meta.imageUrl), k(meta.atlasUrl), meta.lean && k(meta.lean.url), meta.close && k(meta.close.url)];
        for (const p of meta.poses || []) list.push(k(p.url), k(p.url2), p.prop && k(p.prop.url), ...(p.more || []).map(m => k(m.url)));
        const n = { r2: 0, blob: 0, other: 0 }; list.filter(Boolean).forEach(x => n[x]++);
        res.setHeader('Cache-Control', 'no-store');
        // &move=1: copy any pictures still in Vercel Blob into R2 and point the mascot at the copies (safe to repeat)
        if (req.query.move && n.blob) {
          const isBlob = u => u && /vercel-storage\.com/.test(String(u)), stamp = Date.now().toString(36);
          let i = 0;
          const move = async (u, mime) => {
            const bytes = await loadFile(String(u));
            if (!bytes) throw new Error('Could not read a picture from Blob.');
            const type = mime || 'image/webp', ext = (type.split('/')[1] || 'webp').replace('jpeg', 'jpg');
            return (await saveFile(`mascots/${id}/moved-${stamp}-${i++}.${ext}`, bytes, type)).url;
          };
          try {
            if (isBlob(meta.imageUrl)) meta.imageUrl = await move(meta.imageUrl, meta.mime);
            if (isBlob(meta.atlasUrl)) meta.atlasUrl = await move(meta.atlasUrl, meta.atlasMime);
            for (const k of ['lean', 'close']) if (meta[k] && isBlob(meta[k].url)) meta[k].url = await move(meta[k].url, meta[k].mime);
            for (const p of meta.poses || []) {
              if (isBlob(p.url)) p.url = await move(p.url, p.mime);
              if (isBlob(p.url2)) p.url2 = await move(p.url2, p.mime2);
              if (p.prop && isBlob(p.prop.url)) p.prop.url = await move(p.prop.url, p.prop.mime);
              for (const m of p.more || []) if (isBlob(m.url)) m.url = await move(m.url, m.mime);
            }
            await writeJson(`mascots/${id}/data.json`, meta);
          } catch (e) { res.status(502).json({ error: e.message, moved: i }); return; }
          res.json({ moved: i }); return;
        }
        res.json(n); return;
      }
      if (req.query.img === 'pose') {
        const p = (meta.poses || []).find(x => x.name === String(req.query.name || ''));
        if (!p) { res.status(404).json({ error: 'No pose with that name.' }); return; }
        const fi = req.query.f === 'prop' ? 0 : (Number(req.query.f) || 1), two = fi === 2 && p.url2, extra = fi === 0 ? p.prop : fi > 2 && (p.more || [])[fi - 3];
        if ((fi > 2 || fi === 0) && !extra) { res.status(404).json({ error: 'No such frame.' }); return; }
        let bytes = await loadFile(extra ? extra.url : two ? p.url2 : p.url, p.v);
        if (!bytes) { res.status(502).json({ error: 'Could not load the pose.' }); return; }
        let type = (extra ? extra.mime : two ? p.mime2 : p.mime) || 'image/png';
        [bytes, type] = await slim(bytes, type, req);
        if (req.query.fmt === 'png' && type !== 'image/png') { try { const sharp = (await import('sharp')).default; bytes = await sharp(bytes).png().toBuffer(); type = 'image/png'; } catch (e) {} }
        res.setHeader('Content-Type', type); res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); res.setHeader('CDN-Cache-Control', 'public, max-age=86400');   // our CDN keeps pictures a day, so a deleted mascot stops loading within a day res.send(bytes); return;
      }
      if (req.query.img) {
        const close = req.query.img === 'close' && meta.close, lean = req.query.img === 'lean' && meta.lean, atlas = req.query.img === 'atlas' && meta.atlasUrl;
        let bytes = lean ? await loadFile(meta.lean.url, meta.lean.v || '') : close ? await loadFile(meta.close.url, meta.close.v || '') : atlas ? await loadFile(meta.atlasUrl, meta.atlasV || '') : await loadFile(meta.imageUrl);
        if (!bytes) { res.status(502).json({ error: 'Could not load the painting.' }); return; }
        let type = (lean ? meta.lean.mime : close ? meta.close.mime : atlas ? meta.atlasMime : meta.mime) || 'image/webp';
        [bytes, type] = await slim(bytes, type, req);
        // ?fmt=png converts for places that can't read WebP (like the iOS simulator)
        if (req.query.fmt === 'png' && type !== 'image/png') {
          try { const sharp = (await import('sharp')).default; bytes = await sharp(bytes).png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer(); type = 'image/png'; }
          catch (e) { /* fall back to the original format */ }
        }
        // ?b64=1 returns the image as text (handy for tools that can't read binary)
        if (req.query.b64) { res.setHeader('Cache-Control', 'no-store'); res.json({ type, b64: bytes.toString('base64') }); return; }
        res.setHeader('Content-Type', type);
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); res.setHeader('CDN-Cache-Control', 'public, max-age=86400');   // our CDN keeps pictures a day, so a deleted mascot stops loading within a day
        res.send(bytes); return;
      }
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=15'); res.setHeader('x-ck-store', storeName());   // browsers always ask, the CDN keeps it 15s: changes show within ~15s
      const out = { id, mode: meta.mode, grid: meta.grid, face: meta.face, name: meta.name, greeting: meta.greeting, rules: meta.rules || [], reacts: meta.reacts ?? null,
        poses: (meta.poses || []).map(p => ({ name: p.name, desc: p.desc, ...(p.role ? { role: p.role } : {}), ...(p.box ? { box: p.box } : {}), image: `https://${host}/api/mascot?id=${id}&img=pose&name=${p.name}&v=${p.v}`, ...(p.url2 ? { image2: `https://${host}/api/mascot?id=${id}&img=pose&name=${p.name}&f=2&v=${p.v}` } : {}),
          ...(p.more && p.more.length ? { frames: [1, 2, ...p.more.map((_, i) => i + 3)].map(f => `https://${host}/api/mascot?id=${id}&img=pose&name=${p.name}${f > 1 ? `&f=${f}` : ''}&v=${p.v}`) } : {}),
          ...(p.once ? { once: true } : {}), ...(p.air ? { air: p.air } : {}), ...(p.pace ? { pace: p.pace } : {}), ...(p.prop ? { trick: p.trick, prop: `https://${host}/api/mascot?id=${id}&img=pose&name=${p.name}&f=prop&v=${p.v}` } : {}) })),
        image: `https://${host}/api/mascot?id=${id}&img=1` };
      if (meta.atlasUrl) Object.assign(out, { atlas: `https://${host}/api/mascot?id=${id}&img=atlas&v=${meta.atlasV}`, atlasMeta: meta.atlasMeta, atlasFace: meta.atlasFace });
      if (meta.lean) out.lean = `https://${host}/api/mascot?id=${id}&img=lean&v=${meta.lean.v}`;
      if (meta.close) out.close = { atlas: `https://${host}/api/mascot?id=${id}&img=close&v=${meta.close.v}`, atlasMeta: meta.close.meta, atlasFace: meta.close.face };
      res.json(out);
      return;
    }
    res.status(405).json({ error: 'Use GET, POST, PUT or PATCH.' });
  } catch (e) {
    res.status(500).json({ error: String((e && e.message) || e) });
  }
}
