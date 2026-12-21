// Checkout with Stripe (Checkout Sessions, one-time payments).
//   GET /api/checkout?plan=painted          -> sends the buyer to Stripe's payment page
//   GET /api/checkout?plan=credits10|credits30|credits100&key=ck_… -> adds credits to an existing key
//   GET /api/checkout?redeem=<session id>   -> after paying: checks with Stripe that it's paid, then hands out the key (once)
// Env: STRIPE_SECRET_KEY (required). Optional: PRICE_PAINTED / PRICE_CREDITS in cents to change prices.
// Managed Payments is on by default: Stripe sells as merchant of record, so it calculates, collects and files sales
// tax/VAT and sends receipts and invoices. STRIPE_MANAGED=0 turns it off (then STRIPE_TAX=1 / STRIPE_INVOICES=0 apply).
const MANAGED = process.env.STRIPE_MANAGED !== '0';
// The Terms and Privacy Policy a buyer agrees to on /buy (their "last updated" date). /buy sends it back as ?agree=.
export const TERMS_VERSION = '2026-12-21';
// Product tax code Stripe uses for tax. Default: AI as a Service, cloud based, business use (eligible for Managed Payments).
const TAX_CODE = process.env.STRIPE_TAX_CODE || 'txcd_10105002';
import { readKey, readJson, writeJson, storeConnected } from './_keys.js';
import { stripe, fulfil } from './_stripe.js';

const pack = (n, cents) => ({ cents, name: `Critterkit ${n} credits`, desc: `Adds ${n} credits to your Critterkit key. A custom pose uses 1, a new mascot uses 5.`, topup: true });
const PRICES = {
  painted: { cents: Number(process.env.PRICE_PAINTED) || 1900, name: 'Critterkit painted mascot',
    desc: 'Your own mascot, painted in 12 poses and expressions from your description. It reacts to your app on its own, and you can add moments without code. Works on any website and iOS, hosted for you, plus 10 credits for custom poses.' },
  // Done for you: we design and set it up. A service, so it skips Managed Payments (that only covers digital products).
  done: { cents: Number(process.env.PRICE_DONE) || 9900, name: 'Critterkit done for you', service: true,
    desc: 'We design a mascot for your brand, paint it in 12 poses plus 4 custom poses, set up its moments, and send install code for your website or iPhone app. Includes 2 rounds of changes.' },
  credits10: pack(10, 900), credits30: pack(30, 1900), credits100: pack(100, 4900)
};
PRICES.credits = PRICES.credits10;   // old links

// Link checkers and crawlers follow plain links too. They shouldn't open a real checkout (or count as a visitor who left).
const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|whatsapp|telegram|skype|discord|slack|linkedin|pinterest|headless|lighthouse|curl|wget|python|axios|node-fetch|undici|go-http|java\/|okhttp|vercel|monitor|scan/i;
function looksLikeBot(req) {
  const h = req.headers || {}, ua = String(h['user-agent'] || '');
  if (!ua || BOT_UA.test(ua)) return true;
  // a person tapping a link: the browser says it's a navigation, or at least sends a language
  return !h['sec-fetch-mode'] && !h['accept-language'];
}
// Where the click came from: ?ref= or utm_source on the page they were on, else the page itself
function source(req) {
  const r = req.query && req.query.ref; if (r && /^[a-z0-9_-]{1,30}$/i.test(String(r))) return String(r);
  try { const u = new URL(String(req.headers.referer || '')); return (u.searchParams.get('ref') || u.searchParams.get('utm_source') || u.pathname || '/').slice(0, 40); } catch (e) { return 'direct'; }
}
// A tiny daily tally of checkout clicks: people vs bots, by plan and source. Owner can read it with ?stats=1.
async function tally(kind, plan, src) {
  const day = new Date().toISOString().slice(0, 10), path = `stats/checkout-${day}.json`;
  const t = (await readJson(path).catch(() => null)) || { day, people: 0, bots: 0, plans: {}, sources: {} };
  t[kind]++; if (kind === 'people') { t.plans[plan] = (t.plans[plan] || 0) + 1; t.sources[src] = (t.sources[src] || 0) + 1; }
  await writeJson(path, t).catch(() => {});
}

export default async function handler(req, res) {
  if (!process.env.STRIPE_SECRET_KEY) { res.status(500).json({ error: 'Checkout isn’t connected yet. Add STRIPE_SECRET_KEY in Vercel.' }); return; }
  if (!storeConnected()) { res.status(500).json({ error: 'Storage isn’t connected yet.' }); return; }
  const q = req.query || {};
  try {
    if (q.redeem) {
      const id = String(q.redeem);
      if (!/^cs_(live|test)_[A-Za-z0-9]+$/.test(id)) { res.status(400).json({ error: 'That payment link looks off.' }); return; }
      const r = await stripe('GET', `/checkout/sessions/${id}`);
      if (!r.ok) { res.status(r.status === 404 ? 404 : 502).json({ error: 'Couldn’t find that payment. If you were charged, email hello@zerotobuild.dev and we’ll sort it out.' }); return; }
      const s = r.json;
      if (s.status !== 'complete') { res.status(409).json({ status: s.status, error: 'This payment didn’t go through, so nothing was charged.' }); return; }
      if (s.payment_status !== 'paid' && s.payment_status !== 'no_payment_required') { res.status(409).json({ status: 'processing', error: 'Your payment is still going through. Try again in a minute.' }); return; }
      const out = await fulfil(s);
      if (out.deleted) { res.status(410).json(out); return; }
      res.json(out);
      return;
    }

    if (q.stats) {
      if (!process.env.PAINT_PASSCODE || req.headers['x-pip-pass'] !== process.env.PAINT_PASSCODE) { res.status(403).json({ error: 'Owner only.' }); return; }
      const days = [];
      for (let i = 0; i < 14; i++) { const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10), t = await readJson(`stats/checkout-${d}.json`).catch(() => null); if (t) days.push(t); }
      res.setHeader('Cache-Control', 'no-store'); res.json({ days }); return;
    }
    const plan = String(q.plan || 'painted'), p = PRICES[plan];
    if (req.method === 'GET' && looksLikeBot(req)) {   // send bots to the pricing section instead of opening a checkout
      await tally('bots', plan, '');
      res.setHeader('X-Robots-Tag', 'noindex'); res.writeHead(303, { Location: '/#pricing' }); res.end(); return;
    }
    if (!p) { res.status(400).json({ error: 'That one isn’t for sale yet.' }); return; }
    // US only for now, and buyers confirm they're 18+ and agree to the Terms and Privacy Policy on /buy first
    const back = new URLSearchParams({ plan, ...(q.key ? { key: String(q.key) } : {}), ...(q.ref ? { ref: String(q.ref) } : {}) });
    const country = String(req.headers['x-vercel-ip-country'] || '').toUpperCase();
    if (country && country !== 'US') {
      if (req.method === 'GET') { res.writeHead(303, { Location: '/buy?' + back + '&where=1' }); res.end(); return; }
      res.status(451).json({ error: 'Critterkit is only available in the United States for now.' }); return;
    }
    if (q.agree !== TERMS_VERSION) {
      if (req.method === 'GET') { res.writeHead(303, { Location: '/buy?' + back }); res.end(); return; }
      res.status(400).json({ error: 'Confirm you’re 18 or older and agree to the Terms first.', url: '/buy?' + back }); return;
    }
    const topup = q.key && await readKey(String(q.key)) ? String(q.key) : '';
    if (p.topup && !topup) { res.status(400).json({ error: 'Open this from your mascot page so the credits go on your key.' }); return; }
    const origin = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
    const managed = MANAGED && !p.service;
    const form = {
      mode: 'payment',
      'line_items[0][quantity]': 1,
      'line_items[0][price_data][currency]': 'usd',
      'line_items[0][price_data][unit_amount]': p.cents,
      'line_items[0][price_data][product_data][name]': p.name,
      'line_items[0][price_data][product_data][description]': p.desc,
      'line_items[0][price_data][product_data][tax_code]': p.service ? (process.env.STRIPE_TAX_CODE_DONE || 'txcd_20030000') : TAX_CODE,
      'line_items[0][price_data][product_data][images][0]': 'https://www.critterkit.com/img/checkout-pip.png',
      success_url: p.service ? `${origin}/get?thanks={CHECKOUT_SESSION_ID}` : p.topup ? `${origin}/mascots?checkout_id={CHECKOUT_SESSION_ID}` : `${origin}/paint?checkout_id={CHECKOUT_SESSION_ID}`,
      cancel_url: p.topup ? `${origin}/mascots` : p.service ? `${origin}/get#done` : `${origin}/`,
      ...(plan === 'painted' ? { allow_promotion_codes: 'true' } : {}),   // tester codes only work on the $19 plan
      'metadata[plan]': plan,
      'metadata[source]': source(req),
      'metadata[agreed_terms]': TERMS_VERSION, 'metadata[age_18_plus]': 'yes', 'metadata[ip_country]': country || 'unknown',
      'payment_intent_data[metadata][plan]': plan,
      ...(topup ? { 'metadata[topup]': topup } : {}),
      ...(p.service ? {   // what we need to make it: their app, and anything they want us to know
        'custom_fields[0][key]': 'link', 'custom_fields[0][type]': 'text',
        'custom_fields[0][label][type]': 'custom', 'custom_fields[0][label][custom]': 'Your app or website link',
        'custom_fields[0][text][maximum_length]': 255,
        'custom_fields[1][key]': 'notes', 'custom_fields[1][type]': 'text', 'custom_fields[1][optional]': 'true',
        'custom_fields[1][label][type]': 'custom', 'custom_fields[1][label][custom]': 'Ideas for the mascot (optional)',
        'custom_fields[1][text][maximum_length]': 255 } : {}),
      ...(managed ? { 'managed_payments[enabled]': 'true' } : {
        // without Managed Payments: our own note on the pay button, our own invoice, optional Stripe Tax
        'custom_text[submit][message]': p.service ? 'We’ll email you at the address above to get started. Includes 2 rounds of changes. By paying you agree to the Terms at critterkit.com/terms.' : 'All sales are final. By paying you agree to the Terms at critterkit.com/terms.',
        ...(process.env.STRIPE_INVOICES !== '0' ? { 'invoice_creation[enabled]': 'true',
          'invoice_creation[invoice_data][footer]': 'Critterkit is a product of Zero to Build LLC. All sales are final.' } : {}),
        ...(process.env.STRIPE_TAX === '1' ? { 'automatic_tax[enabled]': 'true', 'billing_address_collection': 'required' } : {})
      })
    };
    const r = await stripe('POST', '/checkout/sessions', form);
    if (!r.ok || !r.json.url) {
      console.log('stripe checkout failed', r.status, r.json && r.json.error && r.json.error.message);
      res.status(502).json({ error: 'Couldn’t start checkout. Try again in a moment.' }); return;
    }
    await tally('people', plan, source(req));
    if (req.method === 'GET') { res.writeHead(303, { Location: r.json.url }); res.end(); return; }
    res.json({ url: r.json.url });
  } catch (e) {
    console.log('checkout error', e && e.message);
    res.status(500).json({ error: 'Checkout hit a snag. Try again in a moment.' });
  }
}
