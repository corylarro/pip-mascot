// Runs before cleanUrls, so Google's ownership check gets the .html path as-is (no redirect, no 404).
export const config = { matcher: '/googlefa5aadb2e627aa1f.html' };
export default function middleware() {
  return new Response('google-site-verification: googlefa5aadb2e627aa1f.html', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
