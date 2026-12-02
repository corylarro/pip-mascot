// Google Search Console ownership check. Served from a function so cleanUrls doesn't redirect the .html path.
export default function handler(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end('google-site-verification: googlefa5aadb2e627aa1f.html');
}
