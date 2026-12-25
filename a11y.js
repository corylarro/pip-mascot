// Critterkit site accessibility helpers (WCAG 2.2 AA): a "Skip to content" link, and the "Pause animation" switch in the footer.
(() => {
  const css = document.createElement('style');
  css.textContent = '.ck-skip{position:absolute;left:12px;top:-80px;z-index:2147483647;background:#221E3F;color:#fff;padding:12px 18px;border-radius:12px;font:600 1rem/1.2 system-ui,-apple-system,sans-serif;text-decoration:none;box-shadow:0 0 0 3px #FFD35A}.ck-skip:focus{top:12px}'
    + '.ck-motion{font:inherit;color:inherit;background:none;border:0;padding:2px 0;min-height:24px;text-decoration:underline;text-underline-offset:2px;cursor:pointer}.ck-motion:focus-visible{outline:3px solid currentColor;outline-offset:2px;border-radius:4px}'
    + 'footer a,footer .ck-motion{display:inline-block;min-height:24px;line-height:24px}'
    + 'main[tabindex="-1"]:focus{outline:none}.ck-still *,.ck-still *::before,.ck-still *::after{animation-play-state:paused!important;scroll-behavior:auto!important}';
  document.head.appendChild(css);

  const ready = () => {
    // Skip link to the page's main content
    const main = document.querySelector('main');
    if (main && !document.querySelector('.ck-skip')) {
      if (!main.id) main.id = 'main';
      if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
      const a = document.createElement('a'); a.className = 'ck-skip'; a.href = '#' + main.id; a.textContent = 'Skip to content';
      document.body.prepend(a);
    }
    sync();
  };

  // Pause animation: stops the mascots (and the site's own animations) on every page of this site, remembered in this browser
  const paused = () => { if (window.CritterMotion) return window.CritterMotion.paused; try { return localStorage.getItem('ck-motion') === 'paused'; } catch (e) { return false; } };
  const sync = () => {
    const p = paused();
    document.documentElement.classList.toggle('ck-still', p);
    document.querySelectorAll('[data-motion-toggle]').forEach(b => { b.textContent = p ? 'Play animation' : 'Pause animation'; });
  };
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-motion-toggle]'); if (!b) return;
    if (window.CritterMotion) window.CritterMotion.toggle();
    else { try { paused() ? localStorage.removeItem('ck-motion') : localStorage.setItem('ck-motion', 'paused'); } catch (er) {} }
    const p = paused();
    document.querySelectorAll('iframe').forEach(f => { try { const cm = f.contentWindow && f.contentWindow.CritterMotion; if (cm) p ? cm.pause() : cm.play(); } catch (er) {} });
    sync();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
