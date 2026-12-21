// "My mascots": what a Critterkit key holds. GET /api/me with the key in x-pip-pass.
// With the owner passcode it lists every mascot on the site (newest first), so the owner can open any of them.
//   DELETE /api/me?mascot=ID  deletes one mascot saved with this key: its data, pictures and install record. It stops loading everywhere.
//   DELETE /api/me?all=1      deletes every mascot on this key, then the key itself (credits and order records). Can't be undone.
// Stripe keeps its own record of payments (it has to, for tax), under its own privacy policy.
import { whoIs, refuse, readJson, readKey, writeKey, deleteJson, saveCheckout, indexedMascots, unindexMascot } from './_keys.js';
import { deleteFilesUnder } from './_files.js';

const ID = /^[a-z0-9]{6,24}$/;

async function allMascots() {
  // From the Redis list of mascots
  return Promise.all(((await indexedMascots(60)) || []).map(async id => {
    const d = await readJson(`mascots/${id}/data.json`).catch(() => null);
    return { id, name: (d && d.name) || '', created: (d && d.created) || '' };
  }));
}

// Everything we keep about one mascot
async function wipeMascot(id) {
  const files = await deleteFilesUnder(`mascots/${id}/`);
  await deleteJson(`mascots/${id}/data.json`);
  await deleteJson(`seen/${id}.json`);
  await unindexMascot(id);
  return files;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'DELETE') { res.status(405).json({ error: 'Use GET or DELETE.' }); return; }
  const who = await whoIs(req);
  if (refuse(res, who, 'This page')) return;

  if (req.method === 'DELETE') {
    const q = req.query || {};
    try {
      if (q.mascot) {
        const id = String(q.mascot);
        if (!ID.test(id)) { res.status(400).json({ error: 'That mascot id looks off.' }); return; }
        const mine = who.owner || (who.rec.mascots || []).some(m => m.id === id);
        if (!mine) { res.status(403).json({ error: 'That mascot wasn’t saved with this key. Email hello@zerotobuild.dev from the address you paid with and we’ll delete it.' }); return; }
        await wipeMascot(id);
        if (who.key) { const rec = (await readKey(who.key)) || who.rec; rec.mascots = (rec.mascots || []).filter(m => m.id !== id); await writeKey(who.key, rec); }
        res.json({ deleted: id }); return;
      }
      if (q.all) {
        if (!who.key) { res.status(400).json({ error: 'Sign in with a Critterkit key to delete its account.' }); return; }
        const rec = (await readKey(who.key)) || who.rec, ids = (rec.mascots || []).map(m => m.id).filter(id => ID.test(id));
        for (const id of ids) await wipeMascot(id);
        // each paid order keeps only a marker that it was used, so the same payment can't be redeemed again for a new key
        for (const o of rec.orders || []) if (o && /^cs_(live|test)_[A-Za-z0-9]+$/.test(o.checkout || '')) await saveCheckout(o.checkout, { deleted: true });
        await deleteJson(`keys/${who.key}.json`);
        res.json({ deleted: 'all', mascots: ids.length }); return;
      }
      res.status(400).json({ error: 'Say what to delete: ?mascot=ID or ?all=1.' }); return;
    } catch (e) {
      console.log('delete failed', e && e.message);
      res.status(500).json({ error: 'Deleting hit a snag. Try again, or email hello@zerotobuild.dev and we’ll do it for you.' }); return;
    }
  }

  if (who.owner) { res.json({ owner: true, credits: null, mascots: await allMascots().catch(() => []) }); return; }
  res.json({ credits: who.rec.credits || 0, mascots: (who.rec.mascots || []).map(({ id, name, created }) => ({ id, name, created })) });
}
