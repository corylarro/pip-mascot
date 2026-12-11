/* Try Pip on your own site. Loaded by the "Try Pip here" bookmark from critterkit.com.
   Adds Pip with autopilot to the page you're on, plus a small card. Nothing is installed: reload and he's gone.
   Clicking the bookmark again takes him away. */
(() => {
  const ORIGIN = 'https://www.critterkit.com', PIP = 'e5vy2ewhmfk2', ID = 'critterkit-try';
  const old = document.getElementById(ID);
  if (old) { old.remove(); const m = document.getElementById(ID + '-pip'); if (m) m.remove(); return; }   // second click: take him away

  // The little card, bottom left (Pip lives bottom right). Styled from code so strict sites still show it.
  const card = document.createElement('div'); card.id = ID;
  Object.assign(card.style, { position: 'fixed', left: '16px', bottom: '16px', zIndex: '2147483646', maxWidth: '270px', padding: '14px 34px 14px 16px',
    background: '#221E3F', color: '#fff', borderRadius: '16px', boxShadow: '0 8px 30px rgba(0,0,0,.25)', font: '500 14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif' });
  const line = document.createElement('div'); line.textContent = 'This is Pip, running on your page. Try typing in a form, or submitting one with a blank field.';
  const buy = document.createElement('a'); buy.href = ORIGIN + '/api/checkout?plan=painted&ref=try'; buy.target = '_blank'; buy.rel = 'noopener';
  buy.textContent = 'Make him yours · $19';
  Object.assign(buy.style, { display: 'inline-block', marginTop: '10px', padding: '8px 12px', borderRadius: '10px', background: '#FF9466', color: '#221E3F', fontWeight: '700', textDecoration: 'none' });
  const close = document.createElement('button'); close.type = 'button'; close.textContent = '×'; close.setAttribute('aria-label', 'Remove Pip');
  Object.assign(close.style, { position: 'absolute', top: '8px', right: '8px', width: '22px', height: '22px', padding: '0', lineHeight: '22px', background: 'none', border: '0', color: '#C9C5EA', font: '600 18px/1 sans-serif', cursor: 'pointer' });
  close.onclick = () => { card.remove(); const m = document.getElementById(ID + '-pip'); if (m) m.remove(); };
  const sub = document.createElement('div'); sub.textContent = 'Reload and he’s gone. Nothing was installed.';
  Object.assign(sub.style, { marginTop: '8px', color: '#C9C5EA', fontSize: '12px' });
  card.append(line, buy, sub, close);
  const say = t => { line.textContent = t; buy.style.display = 'none'; };
  // Phones: a compact card (one line and the button) so it doesn't cover the page; Pip stays clear on the right
  if (innerWidth < 600) {
    Object.assign(card.style, { left: '10px', bottom: '12px', maxWidth: Math.max(180, innerWidth - 150) + 'px', padding: '10px 28px 10px 12px', fontSize: '13px', borderRadius: '14px' });
    line.textContent = 'Pip, live on this page. Try a form.'; sub.style.display = 'none';
    Object.assign(buy.style, { marginTop: '8px', padding: '6px 10px', fontSize: '13px' });
  }
  document.body.appendChild(card);

  const add = () => {
    const m = document.createElement('critter-mascot'); m.id = ID + '-pip';
    m.setAttribute('mascot', PIP); m.setAttribute('autopilot', ''); m.setAttribute('greet', ''); m.setAttribute('greeting', "Hi! I'm Pip."); m.setAttribute('seasonal', 'off'); m.setAttribute('no-ping', '');
    m.addEventListener('error', () => say('This site blocks outside content, so Pip can’t load here. Try it on your own app or localhost.'), { once: true });
    document.body.appendChild(m);
  };
  if (window.customElements && customElements.get('critter-mascot')) { add(); return; }
  const s = document.createElement('script'); s.src = ORIGIN + '/critter.js';
  s.onload = add;
  s.onerror = () => say('This site blocks add-ons like this one, so Pip can’t join. Try it on your own app or localhost.');
  document.head.appendChild(s);
})();
