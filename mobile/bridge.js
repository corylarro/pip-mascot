/* Pip mobile bridge: lets a native app (Swift today) drive the mascot.
   Native -> JS: window.Pip.<method>(...)   JS -> native: webkit.messageHandlers.pip.postMessage({type, ...}) */
(function () {
  'use strict';
  var post = function (type, data) {
    var msg = Object.assign({ type: type }, data || {});
    try { window.webkit.messageHandlers.pip.postMessage(msg); } catch (e) { var o = (window.__pipOutbox = window.__pipOutbox || []); o.push(msg); if (o.length > 50) o.shift(); }
  };
  // Forward errors and logs to Xcode's console while testing
  window.addEventListener('error', function (e) { post('log', { level: 'error', text: String(e.message) + ' (' + (e.filename || '').split('/').pop() + ':' + e.lineno + ')' }); });
  window.addEventListener('unhandledrejection', function (e) { post('log', { level: 'error', text: 'Unhandled: ' + String(e.reason && e.reason.message || e.reason) }); });
  ['log', 'warn', 'error'].forEach(function (k) { var orig = console[k]; console[k] = function () { try { post('log', { level: k, text: Array.prototype.map.call(arguments, String).join(' ') }); } catch (x) {} return orig.apply(console, arguments); }; });
  var webpOK = null;
  function testWebP(done) {
    var img = new Image(), finished = false;
    var finish = function (ok) { if (!finished) { finished = true; done(ok); } };
    img.onload = function () {
      try {
        var c = document.createElement('canvas'); c.width = c.height = 8; var x = c.getContext('2d'); x.drawImage(img, 0, 0);
        var d = x.getImageData(3, 3, 1, 1).data; finish(d[3] > 40 && d[0] > 120);
      } catch (e) { finish(false); }
    };
    img.onerror = function () { finish(false); };
    setTimeout(function () { finish(false); }, 1500);
    img.src = 'data:image/webp;base64,UklGRjoCAABXRUJQVlA4WAoAAAAwAAAABwAABwAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZBTFBIDwAAAAEH0MyICAAE4f/bQ0T/QwBWUDggNAAAABACAJ0BKggACAAAwBIloAJ0ugH4AfgAA8gA/vCbQ/9rP84yn8lX/8mO/kx38mO/+SgAAAA=';
  }
  var swapOut = null, el = null, kbTop = null, lastRect = '', target = null, timer = 0;
  var snapAt = 0;
  var busy = function () { return el && (el._touring || Date.now() - (el._goAt || 0) < 3800); };

  // An invisible stand-in for a native view, so the web mascot can walk to it and point at it
  function stand(r) {
    if (!target) { target = document.createElement('div'); target.setAttribute('aria-hidden', 'true');
      target.style.cssText = 'position:fixed;pointer-events:none;visibility:hidden;margin:0'; document.body.appendChild(target); }
    target.style.left = r.x + 'px'; target.style.top = r.y + 'px'; target.style.width = Math.max(1, r.w) + 'px'; target.style.height = Math.max(1, r.h) + 'px';
    target.style.borderRadius = (r.radius || 0) + 'px';
    return target;
  }
  // Tell native where the mascot is, so only taps on the mascot reach it and the app stays usable underneath
  // hidden by the app (Critter.hide): fades out, no hide tab, taps pass through; separate from a person hiding it
  var appHidden = false;
  function setAppHidden(v) {
    appHidden = v; if (!el) return;
    el.style.transition = 'opacity .28s ease'; el.style.opacity = v ? '0' : ''; el.style.pointerEvents = v ? 'none' : '';
    lastRect = null; report();
  }
  function report() {
    if (!el) return;
    if (appHidden) { if (lastRect !== 'app-hidden') { lastRect = 'app-hidden'; post('rect', { x: 0, y: 0, w: 0, h: 0, hidden: true }); } return; }
    var r = el.getBoundingClientRect(), hidden = el.hasAttribute('data-hidden'), box;
    if (hidden) { var left = el.hasAttribute('data-left'); box = { x: left ? r.left : r.right - 52, y: r.bottom - 52, w: 52, h: 52 }; }
    else box = { x: r.left, y: r.top - 30, w: r.width, h: r.height + 30 };   // a little room above for the hide button
    var key = [box.x, box.y, box.w, box.h, hidden].map(function (v) { return typeof v === 'number' ? Math.round(v) : v; }).join(',');
    if (key !== lastRect) { lastRect = key; post('rect', { x: box.x, y: box.y, w: box.w, h: box.h, hidden: hidden }); }
  }
  function kbSpot() {
    if (kbTop == null || !el) return null;
    var s = el._size(), left = el._place().h === 'left';
    return [left ? 10 : innerWidth - s[0] - 10, kbTop - s[1] + 6];
  }

  window.Pip = {
    init: function (cfg) {
      cfg = cfg || {};
      // Check this device can decode WebP with transparency; if not, ask the server for PNG
      if (cfg.mascot && webpOK === null) {
        testWebP(function (ok) {
          webpOK = ok;
          if (!ok) { window.PIP_IMAGE_FORMAT = 'png'; post('log', { level: 'log', text: 'WebP not supported here, using PNG images' }); }
          window.Pip.init(cfg);
        });
        return;
      }
      if (el && (el.getAttribute('mascot') || '') !== (cfg.mascot || '')) {
        // a different mascot: the old one vanishes in a puff of smoke while the new one arrives
        var old = el; el = null;
        try { if (old._m && old._m.emote) old._m.emote('smoke'); old.style.transition = 'opacity .28s, transform .28s'; old.style.opacity = '0'; } catch (e) {}
        setTimeout(function () { old.remove(); }, 300);
      } else if (el && cfg.framing && el.hasAttribute('data-framed')) {
        // same mascot, new size or framing inside a native layout: keep the old one on screen until the new one is drawn, then fade it out (no blank flash)
        var prev = el, pr = prev.getBoundingClientRect(); el = null;
        prev.style.position = 'fixed'; prev.style.left = pr.left + 'px'; prev.style.top = pr.top + 'px'; prev.style.width = pr.width + 'px'; prev.style.margin = '0'; prev.style.zIndex = '2';
        var gone = false, drop = function () { if (gone) return; gone = true; prev.style.transition = 'opacity .26s ease'; prev.style.opacity = '0'; setTimeout(function () { prev.remove(); }, 300); };
        swapOut = drop; setTimeout(drop, 2500);
      } else if (el) el.remove();
      el = document.createElement('critter-mascot');
      var framed = cfg.framing === 'face' || cfg.framing === 'head' || cfg.framing === 'body';
      if (framed) el.setAttribute('data-framed', '');
      if (swapOut) { var so = swapOut; swapOut = null; el.addEventListener('ready', function () { setTimeout(so, 60); }); }
      if (cfg.framing === 'body') {
        // the whole mascot standing in a native layout (CritterFace(framing: .body)): sized to fit, centered, feet near the bottom
        var H = cfg.height || innerHeight, size = Math.round(Math.min(innerWidth * 0.62, H * 0.86 / 1.12));
        el.style.cssText = 'display:block;margin:' + Math.max(0, Math.round(H - size * 1.12 - H * 0.04)) + 'px auto 0;--pip-size:' + size + 'px';
      } else if (framed) {
        // inside a native layout (CritterFace): fills the view, no floating, no hit-testing reports
        el.setAttribute('framing', cfg.framing); if (cfg.peer) el.setAttribute('peer', '');
        el.style.cssText = 'display:block;width:100vw;height:' + (cfg.height ? cfg.height + 'px' : '100vh');
      } else el.setAttribute('float', '');
      if (cfg.mascot) el.setAttribute('mascot', cfg.mascot);
      if (cfg.position) el.setAttribute('position', cfg.position);
      if (cfg.offset) el.setAttribute('offset', cfg.offset.join(' '));
      if (cfg.size) el.setAttribute('size', String(cfg.size));
      if (cfg.greet) el.setAttribute('greet', '');
      if (cfg.greeting) el.setAttribute('greeting', cfg.greeting);
      if (cfg.hideable === false) el.setAttribute('no-hide', '');
      if (cfg.seasonal) el.setAttribute('seasonal', cfg.seasonal);
      el.setAttribute('sleep-after', String(cfg.sleepAfter == null ? 30 : cfg.sleepAfter));
      el.setAttribute('avoid', 'false');   // nothing else lives in this layer
      ['ready', 'error', 'statechange', 'pip:hide', 'pip:show'].forEach(function (n) {
        el.addEventListener(n, function (e) { post(n.replace('pip:', ''), { state: e.detail && e.detail.state }); setTimeout(report, 60); });
      });
      // Switches saved on the My mascot page, so the app's own (native) autopilot can follow them too
      el.addEventListener('ready', function () { post('reacts', { list: Array.isArray(el._remoteReacts) ? el._remoteReacts : null }); });
      el.addEventListener('pointerdown', function () { post('tap'); });
      document.body.appendChild(el);
      el._kbSpot = kbSpot;
      if (appHidden && !framed) setAppHidden(true);
      post('log', { level: 'log', text: 'mascot created (' + (cfg.mascot ? 'painted ' + cfg.mascot : 'drawn') + '), page ' + innerWidth + 'x' + innerHeight + ', custom element ' + (customElements.get('critter-mascot') ? 'ok' : 'MISSING') });
      clearInterval(timer); if (!framed) timer = setInterval(report, 50);
      return true;
    },
    setOffset: function (x, y) { if (el) el.setAttribute('offset', x + ' ' + y); },
    react: function (s, ms) { if (el) el.react(s, ms || 2400); },
    setState: function (s) { if (el) el.setState(s); },
    say: function (t, ms) { if (el) el.say(t, { hold: ms || 2400 }); },
    lookAt: function (x, y) { if (el) el.lookAt(x, y); },
    cover: function (on) { if (el) el.cover(!!on); },
    // A key was typed in the app: glance at the caret and give a tiny bounce, like the web autopilot does
    typing: function (x, y) { if (!el || !el._m) return; if (x != null) el.lookAt(x, y); if (el._m.bump) el._m.bump(); },
    goTo: function (r, opts) { if (el && el.goTo) return el.goTo(stand(r), opts || {}); },
    home: function () { if (el && el.home) el.home(); },
    peer: function (ms) { if (el && el.peer) el.peer(ms || 2800); },
    // pose pack moments
    sign: function (t, ms) { if (el && el.sign) el.sign(t, ms || 3400); },
    thumbsUp: function (t) { if (el && el.thumbsUp) el.thumbsUp(t || ''); },
    sit: function (r, opts) { if (el && el.sit) el.sit(stand(r), opts || {}); },
    pointDown: function (r, opts) { if (el && el.pointDown) el.pointDown(stand(r), opts || {}); },
    peekFrom: function (r, opts) { if (el && el.peekFrom) el.peekFrom(stand(r), opts || {}); },
    // The app view Pip is sitting on, peeking from or pointing at moved (scrolling): ride along with it, or head home once it's scrolled away
    track: function (r) {
      if (!el || !target || !r) return;
      var ox = parseFloat(target.style.left) || 0, oy = parseFloat(target.style.top) || 0;
      stand(r);
      if (el._perched !== target && el._peekEl !== target) return;
      if (r.y + r.h < 0 || r.y > innerHeight) { el.home(); return; }
      if (el._shift) el._shift(r.x - ox, r.y - oy);
    },
    tour: function (steps, done) {
      if (!el || !el.tour) return;
      var list = (steps || []).map(function (s) {
        var r = s.r;
        return { text: s.text, mode: s.mode, state: s.state,
          target: { scrollIntoView: function () {}, getBoundingClientRect: function () { return { left: r.x, top: r.y, right: r.x + r.w, bottom: r.y + r.h, width: r.w, height: r.h, x: r.x, y: r.y }; } } };
      });
      return el.tour(list, { done: done || undefined });
    },
    stopTour: function () { if (el && el.stopTour) el.stopTour(); },
    // Someone took a screenshot: a photo pose (if the mascot has one named "photo") and a line
    snap: function () {
      if (!el || !el._m) return;
      // iOS only tells us after the picture is taken, so the first one always misses the pose. Make that the joke:
      // he asks for another and holds the pose, so the second screenshot catches it.
      var m = el._m, hasPose = (m.poses && m.poses.photo) || (m._posePending && m._posePending.photo) || (m.rig && m.rig.poses && m.rig.poses.photo);
      var now = Date.now(), second = now - (snapAt || 0) < 45000; snapAt = second ? 0 : now;
      var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
      setTimeout(function () {
        if (second) {
          if (hasPose) el.pose('photo', 2200); else el.react('love', 2200);
          el.say(pick(['Perfect. Frame that one.', 'Nailed it.', 'That\'s my good side.']), { hold: 2200 });
        } else if (hasPose) {
          el.pose('photo', 8000);
          el.say(pick(['Wait, I wasn\'t ready! Take another one.', 'Hold on, again! I\'m ready now.', 'I blinked! One more.']), { hold: 3000 });
        } else {
          el.react('love', 2400);
          el.say(pick(['Ooh, did I make it in?', 'Get my good side!', 'Send me that one.']), { hold: 2400 });
        }
      }, 250);
    },
    // Dashboard moments in an iOS app: Swift reports taps (kind 'click') and screens (kind 'visit'), plus where each .critterTarget is
    rule: function (kind, value, targets) { if (el && el._ruleHit) el._ruleHit(kind, value, targets); },
    play: function (steps, values) { if (el && el.play) el.play(steps || [], values || {}); },
    moment: function (name, opts) { if (!el || !el.moment) return; opts = opts || {}; if (opts.rect) { opts.at = stand(opts.rect); delete opts.rect; } el.moment(name, opts); },
    season: function (name) { if (el) el.setAttribute('seasonal', name || 'auto'); },
    hide: function () { setAppHidden(true); },
    show: function () { setAppHidden(false); },
    // The on-screen keyboard's top edge in points (null when it closes). Pip sits on it.
    keyboard: function (top) {
      kbTop = (top == null || top <= 0) ? null : top;
      if (el) el._kbTop = kbTop;
      if (!el || !el._m) return;
      if (kbTop == null) { if (!busy()) el.home(); return; }
      if (busy()) return;
      var p = kbSpot(); el.walkTo(p[0], p[1], { ms: 360 });
    }
  };
  post('loaded');
})();
