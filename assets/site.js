/* ==========================================================================
   AARYA — shared script for the inner pages.
   Builds the header / menu / footer, runs the page-transition curtain,
   splits headings, and exposes window.Site for the page scripts.
   Needs GSAP + ScrollTrigger loaded before it.
   ========================================================================== */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (a, b, x) => Math.min(b, Math.max(a, x));
  const pad2 = (n) => String(n).padStart(2, '0');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- edit the site map here ---------- */
  const PAGES = [
    { key: 'work',     href: 'work',          label: 'Work',        num: '02' },
    { key: 'services', href: 'services',      label: 'Services',    num: '03' },
    { key: 'about',    href: 'about',         label: 'About',       num: '04' },
    { key: 'contact',  href: 'contact',       label: 'Contact',     num: '05' },
    { key: 'book',     href: 'book',          label: 'Book a call', num: '06' },
  ];
  const HOME = { key: 'home', href: './', label: 'Home', num: '01' };
  const ARROW = '<svg viewBox="0 0 8 8" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M.8 7.2 7.2.8M1.6.8h5.6v5.6"/></svg>';
  const ARROW_BIG = '<svg class="ft-arrow" viewBox="0 0 40 40" aria-hidden="true"><path d="M5 35 35 5M12 5h23v23"/></svg>';

  const Site = window.Site = { $, $$, clamp, pad2, reduce, fine, PAGES, ARROW, introTL: null };
  const queue = [];
  let booted = false;
  Site.ready = (fn) => (booted ? fn() : queue.push(fn));

  if (fine) document.documentElement.classList.add('hov');   // hover styles only on real hover devices

  const key = document.body.dataset.page || '';
  const hasGsap = !!(window.gsap && window.ScrollTrigger);

  /* ====================================================================
     Text splitting. Chars keep the font's kerning: we measure the natural
     position of each glyph first, then add the difference as margin.
     ==================================================================== */
  Site.splitChars = function (el) {
    if (el._chars) return el._chars;
    const text = el.textContent.trim().replace(/\s+/g, ' ');
    el.textContent = text;
    const tn = el.firstChild;
    const fs = parseFloat(getComputedStyle(el).fontSize) || 16;
    const rg = document.createRange();
    const xs = [];
    for (let i = 0; i < text.length; i++) { rg.setStart(tn, i); rg.setEnd(tn, i + 1); xs.push(rg.getBoundingClientRect().left); }

    el.setAttribute('aria-label', text);
    el.textContent = '';
    const chars = [];
    const idx = [];
    text.split(' ').forEach((word, wi, arr) => {
      const w = document.createElement('span');
      w.className = 'w'; w.setAttribute('aria-hidden', 'true');
      for (const ch of word) {
        const c = document.createElement('span');
        c.className = 'c'; c.textContent = ch; w.appendChild(c); chars.push(c);
      }
      el.appendChild(w);
      if (wi < arr.length - 1) el.appendChild(document.createTextNode(' '));
    });
    // position of every char in the original string (skipping spaces)
    for (let i = 0; i < text.length; i++) if (text[i] !== ' ') idx.push(i);
    chars.forEach((c, k) => {
      const i = idx[k], j = idx[k + 1];
      if (j === undefined || j !== i + 1) return;              // only inside a word
      const gap = (xs[j] - xs[i]) - c.getBoundingClientRect().width;
      const em = gap / fs;
      if (Math.abs(em) < .12) c.style.marginRight = em.toFixed(4) + 'em';
    });
    el._chars = chars;
    return chars;
  };

  Site.splitWords = function (el) {
    if (el._words) return el._words;
    const text = el.textContent.trim().replace(/\s+/g, ' ');
    el.setAttribute('aria-label', text);
    el.textContent = '';
    const words = text.split(' ').map((t, i, arr) => {
      const s = document.createElement('span');
      s.className = 'wd'; s.setAttribute('aria-hidden', 'true'); s.textContent = t;
      el.appendChild(s);
      if (i < arr.length - 1) el.appendChild(document.createTextNode(' '));
      return s;
    });
    el._words = words;
    return words;
  };

  /* ====================================================================
     Marquee that speeds up and flips with the scroll direction.
     Markup: .mq > .mq-track > .mq-set (two identical sets)
     ==================================================================== */
  Site.marquee = function (el, { speed = 70, dir = 1 } = {}) {
    const track = $('.mq-track', el);
    if (!track || reduce || !hasGsap) return;
    let x = 0, boost = 0, sign = 1, vis = true;
    new IntersectionObserver((e) => { vis = e[0].isIntersecting; }).observe(el);
    ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate(self) { sign = self.direction === 1 ? 1 : -1; boost = Math.min(7, Math.abs(self.getVelocity()) / 320); },
    });
    gsap.ticker.add((t, dt) => {
      if (!vis) return;
      const w = track.scrollWidth / 2;
      if (!w) return;
      x -= speed * dir * sign * (1 + boost) * dt / 1000;
      boost *= Math.pow(.04, dt / 1000);
      if (x <= -w) x += w; else if (x > 0) x -= w;
      track.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
    });
  };

  /* Button that leans toward the pointer. */
  Site.magnetic = function (el, strength = .3) {
    if (!fine || reduce || !hasGsap) return;
    const qx = gsap.quickTo(el, 'x', { duration: .5, ease: 'power3' });
    const qy = gsap.quickTo(el, 'y', { duration: .5, ease: 'power3' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      qx((e.clientX - (r.left + r.width / 2)) * strength);
      qy((e.clientY - (r.top + r.height / 2)) * strength);
    });
    el.addEventListener('pointerleave', () => { qx(0); qy(0); });
  };

  /* India time, used by the clock fields. */
  Site.istClock = function () {
    const f = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' });
    const tick = () => $$('[data-clock]').forEach((n) => { n.textContent = f.format(new Date()) + ' IST'; });
    tick(); setInterval(tick, 15000);
  };

  /* ====================================================================
     Chrome: header, mobile menu, rails, footer
     ==================================================================== */
  function buildChrome() {
    const links = PAGES.filter((p) => p.key !== 'book')
      .map((p) => `<li><a class="lk" href="${p.href}"${p.key === key ? ' aria-current="page"' : ''}>${p.label}</a></li>`).join('');

    const hd = document.createElement('header');
    hd.className = 'hd';
    hd.innerHTML =
      `<a class="logo" href="${HOME.href}" aria-label="AARYA home">AARYA®</a>` +
      `<nav class="links" aria-label="Main"><ul>${links}</ul></nav>` +
      `<a class="book" href="book"${key === 'book' ? ' aria-current="page"' : ''}>BOOK A CALL${ARROW}</a>` +
      `<button class="menu-btn" type="button" aria-expanded="false" aria-controls="mm">MENU</button>`;

    const mm = document.createElement('div');
    mm.className = 'mm'; mm.id = 'mm';
    mm.innerHTML =
      `<nav aria-label="Menu"><ul>${[HOME, ...PAGES].map((p) =>
        `<li><a href="${p.href}"${p.key === key ? ' aria-current="page"' : ''}><small>${p.num}</small>${p.label}</a></li>`).join('')}</ul></nav>` +
      `<div class="mm-foot"><span>Based in India</span><span data-clock></span></div>`;

    const rails = document.createElement('div');
    rails.className = 'rails'; rails.setAttribute('aria-hidden', 'true');
    rails.innerHTML = '<i></i><i></i>';

    const idx = PAGES.findIndex((p) => p.key === key);
    const next = idx >= 0 && idx < PAGES.length - 1 ? PAGES[idx + 1] : HOME;
    const ft = document.createElement('footer');
    ft.className = 'ft';
    ft.innerHTML =
      `<a class="ft-next" href="${next.href}">` +
        `<span class="lbl"><span>Next — ${next.num}</span><span>${next === HOME ? 'Back to the start' : 'Continue'}</span></span>` +
        `<span class="ft-title disp" data-split data-foot>${next.label}</span>${ARROW_BIG}` +
      `</a>` +
      `<div class="ft-row"><span>© 2026 AARYA</span><span>Based in India</span><button type="button" data-top>Back to top ↑</button></div>`;

    document.body.prepend(rails);
    document.body.append(hd, mm, ft);
  }

  /* ====================================================================
     Page transition: cream bars wipe over the page, then we navigate.
     ==================================================================== */
  /* ---------- warm the cache: fetch the other pages quietly, so a tap loads from memory ---------- */
  const warmed = new Set();
  const saver = () => { const c = navigator.connection; return !!(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))); };
  function warm(url) {
    try {
      const u = new URL(url, location.href);
      if (u.origin !== location.origin || u.href.split('#')[0] === location.href.split('#')[0] || warmed.has(u.pathname)) return;
      warmed.add(u.pathname);
      fetch(u.href, { credentials: 'same-origin', priority: 'low' }).then((r) => r.arrayBuffer()).catch(() => {});
    } catch (e) { /* never block the page */ }
  }
  Site.warm = warm;
  const hint = (e) => { const a = e.target.closest && e.target.closest('a'); if (a && !saver()) warm(a.href); };
  document.addEventListener('pointerover', hint, { passive: true });
  document.addEventListener('touchstart', hint, { passive: true });

  let leaving = false;
  function leave(url) {
    if (leaving) return;
    leaving = true;
    if (reduce || !hasGsap) { location.href = url; return; }
    const c = $('.curtain'), ct = $('.curtain .ct');
    const bars = $$('.curtain i');
    const file = (url.split('#')[0].split('?')[0].split('/').pop() || 'index.html').toLowerCase();
    const dest = PAGES.concat(HOME).find((p) => p.href === file);
    if (ct) { ct.textContent = dest && dest.key !== 'home' ? dest.label : 'AARYA®'; gsap.set(ct, { autoAlpha: 0, y: 30 }); }
    c.style.visibility = 'visible'; c.style.pointerEvents = 'auto';
    gsap.set(bars, { scaleY: 0, transformOrigin: '50% 100%' });
    let go = false;
    const nav = () => { if (go) return; go = true; location.href = url; };
    gsap.to(bars, {
      scaleY: 1, duration: .32, ease: 'expo.inOut', stagger: { each: .02, from: 'start' },
      onUpdate() { if (this.progress() > .7) nav(); },           // start loading the next page before the wipe has finished
      onComplete: nav,
    });
    if (ct) gsap.to(ct, { autoAlpha: 1, y: 0, duration: .3, delay: .06, ease: 'expo.out' });
    setTimeout(nav, 900);                                        // safety net (background tabs throttle GSAP)
  }

  function lift() {
    const c = $('.curtain');
    if (!c) return;
    if (reduce || !hasGsap) { c.remove(); return; }
    const bars = $$('.curtain i');
    gsap.set(bars, { scaleY: 1, transformOrigin: '50% 0%' });
    c.style.visibility = 'visible'; c.style.pointerEvents = 'none';
    const ct = $('.curtain .ct');
    if (ct) gsap.to(ct, { autoAlpha: 0, y: -24, duration: .25, delay: .02, ease: 'power2.in' });
    gsap.to(bars, {
      scaleY: 0, duration: .5, ease: 'expo.inOut', stagger: { each: .03, from: 'start' }, delay: .04,
      onComplete: () => { c.style.visibility = 'hidden'; },
    });
    gsap.delayedCall(.3, () => Site.introTL.play());
  }

  addEventListener('pageshow', (e) => {                         // back/forward cache
    if (!e.persisted) return;
    leaving = false;
    closeMenu(true);
    const c = $('.curtain');
    if (c && hasGsap) { gsap.set($$('.curtain i'), { scaleY: 0 }); c.style.visibility = 'hidden'; c.style.pointerEvents = 'none'; }
  });

  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a');
    if (!a) return;
    const href = a.getAttribute('href');
    if (href === '#') { e.preventDefault(); return; }
    if (!href || href[0] === '#' || a.target === '_blank' || a.hasAttribute('download') || /^(mailto:|tel:|https?:|blob:)/.test(href)) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    /* tapping the page you are already on just closes the menu (no reload) */
    const norm = (p) => p.replace(/index\.html$/, '').replace(/\.html$/, '').replace(/\/+$/, '') || '/';
    const u = new URL(a.href, location.href);
    if (u.origin === location.origin && norm(u.pathname) === norm(location.pathname) && !u.hash) { closeMenu(); return; }
    /* the menu stays open under the curtain, so it never flashes the old page before the wipe */
    leave(a.href);
  });

  /* ---------- mobile menu ---------- */
  let menuOpen = false, menuTween = null;
  function closeMenu(instant) { if (menuOpen) toggleMenu(false, instant); }
  function toggleMenu(open, instant) {
    const btn = $('.menu-btn'), mm = $('#mm');
    menuOpen = open;
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'CLOSE' : 'MENU';
    document.documentElement.style.overflow = open ? 'hidden' : '';
    if (!hasGsap || reduce || instant) { mm.style.visibility = open ? 'visible' : 'hidden'; mm.style.clipPath = open ? 'none' : ''; return; }
    if (menuTween) menuTween.kill();
    const items = $$('.mm a', mm);
    if (open) {
      gsap.set(mm, { visibility: 'visible' });
      gsap.set(items, { yPercent: 110 });
      menuTween = gsap.timeline()
        .to(mm, { clipPath: 'inset(0% 0 0% 0)', duration: .7, ease: 'expo.inOut' })
        .to(items, { yPercent: 0, duration: .8, ease: 'expo.out', stagger: .06 }, .25);
    } else {
      menuTween = gsap.timeline({ onComplete: () => gsap.set(mm, { visibility: 'hidden' }) })
        .to(mm, { clipPath: 'inset(0% 0 100% 0)', duration: .55, ease: 'expo.inOut' });
    }
  }

  /* ====================================================================
     Common behaviour (runs once fonts are ready)
     ==================================================================== */
  function common() {
    const hd = $('.hd');
    Site.istClock();

    $('.menu-btn').addEventListener('click', () => toggleMenu(!menuOpen));
    addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
    addEventListener('resize', () => { if (innerWidth > 767) closeMenu(true); });
    $('[data-top]').addEventListener('click', () => scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }));

    if (reduce) return;

    /* header: hides on the way down, returns on the way up */
    ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate(self) {
        const y = self.scroll();
        hd.classList.toggle('is-line', y > 8);
        hd.classList.toggle('is-hidden', self.direction === 1 && y > 260 && !menuOpen);
      },
    });

    /* intro (played when the curtain starts lifting) */
    const tl = Site.introTL;
    tl.from('.hd > *', { autoAlpha: 0, y: -14, duration: .8, ease: 'power3.out', stagger: .08 }, .1)
      .from('.rails i', { scaleY: 0, transformOrigin: '50% 0', duration: 1.5, ease: 'expo.out', stagger: .15 }, .1);
    $$('[data-split][data-load]').forEach((el, i) => {
      tl.from(Site.splitChars(el).map((c) => c), { yPercent: 118, duration: 1.15, ease: 'expo.out', stagger: .045 }, .15 + i * .12);
    });
    const ins = $$('[data-in]');
    if (ins.length) tl.from(ins, { autoAlpha: 0, y: 26, duration: .9, ease: 'power3.out', stagger: .09 }, .55);
    $$('.ph .hl').forEach((h) => tl.from(h, { scaleX: 0, duration: 1.4, ease: 'expo.out' }, .6));

    /* headings further down the page rise in when scrolled to */
    $$('[data-split]:not([data-load])').forEach((el) => {
      if (el.dataset.split === 'words') return;
      gsap.from(Site.splitChars(el), {
        yPercent: 118, duration: 1.1, ease: 'expo.out', stagger: .035,
        scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      });
    });

    /* generic fade-ups */
    const items = $$('[data-reveal]');
    if (items.length) {
      gsap.set(items, { autoAlpha: 0, y: 36 });
      ScrollTrigger.batch(items, {
        start: 'top 92%', once: true,
        onEnter: (b) => gsap.to(b, { autoAlpha: 1, y: 0, duration: .95, ease: 'power3.out', stagger: .09, overwrite: true }),
      });
    }

    /* hairlines draw themselves */
    $$('.hl:not(.ph .hl)').forEach((h) => gsap.from(h, { scaleX: 0, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 94%', once: true } }));

    /* footer */
    const ft = $('.ft');
    gsap.from($$('.ft .lbl, .ft-arrow, .ft-row'), { autoAlpha: 0, y: 20, duration: .9, ease: 'power3.out', stagger: .1, scrollTrigger: { trigger: ft, start: 'top 85%', once: true } });
  }

  /* ====================================================================
     Boot
     ==================================================================== */
  buildChrome();

  async function boot() {
    if (!hasGsap) { document.documentElement.classList.add('safe'); console.warn('GSAP failed to load: showing the page without animation.'); return; }
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    Site.introTL = gsap.timeline({ paused: true });

    await Promise.race([
      Promise.all([document.fonts.load('100px Anton'), document.fonts.load('500 14px Inter')]),
      new Promise((r) => setTimeout(r, 800)),
    ]).catch(() => {});

    $$('[data-split]').forEach((el) => { if (el.dataset.split === 'words') Site.splitWords(el); else Site.splitChars(el); });
    common();
    queue.forEach((fn) => { try { fn(); } catch (err) { console.error(err); } });
    booted = true;
    ScrollTrigger.refresh();
    lift();
    if (!saver()) (window.requestIdleCallback || ((f) => setTimeout(f, 800)))(() => PAGES.forEach((p) => warm(p.href)), { timeout: 2500 });
  }

  setTimeout(() => document.documentElement.classList.add('safe'), 3500);   // failsafe: never leave the page covered
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
