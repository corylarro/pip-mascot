// One-time move of mascot pictures from Vercel Blob to Cloudflare R2. Owner only.
// POST /api/migrate (x-pip-pass: owner passcode) moves up to 15 mascots per call; call again until "left" is 0.
// Safe to repeat: pictures already in R2 are skipped, and a mascot's data only changes after its copies are saved.
import { whoIs, refuse, readJson, writeJson, indexedMascots } from './_keys.js';
import { saveFile, loadFile, filesStore } from './_files.js';

const name = url => decodeURIComponent(new URL(url).pathname.slice(1));   // mascots/<id>/...
async function move(url, v, type) {
  if (!url || url.startsWith('r2:')) return url;
  const bytes = await loadFile(url, v);
  if (!bytes) throw new Error('Could not read ' + url);
  return (await saveFile(name(url), bytes, type)).url;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ error: 'Use POST.' }); return; }
  const who = await whoIs(req);
  if (refuse(res, who, 'Moving pictures')) return;
  if (!who.owner) { res.status(403).json({ error: 'Owner only.' }); return; }
  if (filesStore() !== 'r2') { res.status(400).json({ error: 'Add the R2 keys in Vercel first.' }); return; }
  const ids = (await indexedMascots(5000)) || [];
  let moved = 0, left = 0; const failed = [];
  for (const id of ids) {
    const m = await readJson(`mascots/${id}/data.json`).catch(() => null);
    if (!m) continue;
    const todo = [m.imageUrl, m.atlasUrl, ...(m.poses || []).flatMap(p => [p.url, p.url2, p.prop && p.prop.url, ...(p.more || []).map(f => f.url)])].some(u => u && !u.startsWith('r2:'));
    if (!todo) continue;
    if (moved >= 15) { left++; continue; }
    try {
      m.imageUrl = await move(m.imageUrl, null, m.mime);
      if (m.atlasUrl) m.atlasUrl = await move(m.atlasUrl, m.atlasV || '', m.atlasMime);
      for (const p of m.poses || []) {
        p.url = await move(p.url, p.v, p.mime);
        if (p.url2) p.url2 = await move(p.url2, p.v, p.mime2);
        if (p.prop) p.prop.url = await move(p.prop.url, p.v, p.prop.mime);
        for (const f of p.more || []) f.url = await move(f.url, p.v, f.mime);
      }
      await writeJson(`mascots/${id}/data.json`, m); moved++;
    } catch (e) { failed.push({ id, error: String(e.message || e) }); }
  }
  res.json({ moved, left, failed, total: ids.length });
}
