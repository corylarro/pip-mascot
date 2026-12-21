// "My mascots": what a Critterkit key holds. GET /api/me with the key in x-pip-pass.
// With the owner passcode it lists every mascot on the site (newest first), so the owner can open any of them.
import { whoIs, refuse, readJson, indexedMascots } from './_keys.js';

async function allMascots() {
  // From the Redis list of mascots
  return Promise.all(((await indexedMascots(60)) || []).map(async id => {
    const d = await readJson(`mascots/${id}/data.json`).catch(() => null);
    return { id, name: (d && d.name) || '', created: (d && d.created) || '' };
  }));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') { res.status(405).json({ error: 'Use GET.' }); return; }
  const who = await whoIs(req);
  if (refuse(res, who, 'This page')) return;
  if (who.owner) { res.json({ owner: true, credits: null, mascots: await allMascots().catch(() => []) }); return; }
  res.json({ credits: who.rec.credits || 0, mascots: (who.rec.mascots || []).map(({ id, name, created }) => ({ id, name, created })) });
}
