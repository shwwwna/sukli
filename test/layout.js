// Opens the game at seven screen sizes, light and dark, and reports anything cut off, too small to tap or off the screen.
// Pictures go to test/shots. Run: node test/layout.js
const L = require('./lib.js');
const SIZES = [
  [360, 560],
  [390, 664],
  [412, 800],
  [412, 915, 'dark'],
  [720, 1000],
  [844, 390],
  [1280, 800],
];
(async () => {
  const srv = await L.serve(),
    b = await L.launch(),
    log = [];
  let failed = 0;
  await Promise.all([
    ...SIZES.map(async ([w, h, scheme]) => {
      const c = await b.newContext({
          viewport: { width: w, height: h },
          deviceScaleFactor: w < 800 ? 2 : 1,
          hasTouch: w < 900,
          isMobile: w < 900,
          colorScheme: scheme || 'light',
        }),
        p = await c.newPage(),
        t = `${w}x${h}${scheme || ''}`;
      L.watch(p, log, t);
      const check = () =>
        p.evaluate(() => {
          const W = innerWidth,
            H = innerHeight,
            bad = [];
          if (document.documentElement.scrollWidth > W || document.documentElement.scrollHeight > H)
            bad.push('page scrolls');
          for (const e of document.querySelectorAll(
            'button,#by,#card,#tip,#top>*,#say,#name,#total,#paid,#has,#has span,#why,#why p,#missb,#day,#cash,#hero,#body,h1,h2,.lead,.how,dl,.n,.stk,#askq',
          )) {
            if (e.closest('[inert]') || e.closest('[hidden]')) continue;
            const s = getComputedStyle(e),
              r = e.getBoundingClientRect();
            if (s.visibility == 'hidden' || !r.width) continue;
            const n = e.id || e.className || e.dataset.x || e.tagName;
            if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1)
              bad.push('off screen ' + n + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round));
            if (e.className == 'n' && (r.right > W - 8 || r.left < 8))
              bad.push('count at the edge ' + Math.round(r.right));
            if (e.dataset.x && r.height > 150) bad.push('ask button too tall ' + Math.round(r.height));
            if (['BUTTON', 'A'].includes(e.tagName) && !e.closest('#laid') && (r.width < 44 || r.height < 40))
              bad.push('small target ' + n + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
            if (
              (e.scrollWidth > e.clientWidth + 1 && !['gain'].includes(e.id) && !e.querySelector('.n')) ||
              (e.id == 'body' && e.scrollHeight > e.clientHeight + 1)
            )
              bad.push('clipped ' + n + ' ' + [e.scrollWidth, e.clientWidth, e.scrollHeight, e.clientHeight]);
          }
          const o = document.querySelector('#order'),
            k = [...o.children].map((x) => x.getBoundingClientRect()),
            or = o.getBoundingClientRect();
          if (!o.inert && k.some((q) => q.top < or.top - 1 || q.bottom > or.bottom + 1))
            bad.push(
              'order overflows by ' +
                Math.round(Math.max(...k.map((q) => Math.max(or.top - q.top, q.bottom - or.bottom)))),
            );
          return bad;
        });
      await p.goto(srv.url);
      await p.evaluate(() => document.fonts.ready);
      await p.waitForLoadState('networkidle');
      await p.waitForTimeout(150);
      await p.screenshot({ path: L.OUT + t + '-start.png' });
      const a = await check();
      await p.click('#start');
      await p.waitForTimeout(700);
      await p.evaluate(() => {
        const T = window.__t,
          S = T.S;
        S.line[0] = { id: 900, name: 'Aling Cora', kid: false, kind: '', tone: 1 };
        document.querySelector('#name').textContent = 'Aling Cora';
        S.n = 8;
        S.till = { 500: 1, 200: 0, 100: 3, 50: 2, 20: 12, 10: 2, 5: 3, 1: 0 };
        S.cur = {
          kind: '',
          total: 44,
          paid: 200,
          cash: [200],
          change: 156,
          pocket: { 1: 4, 5: 2, 10: 2, 20: 1, 50: 1, 100: 1 },
          small: null,
          say: 'Pabili po.',
        };
        S.t = 12;
        S.kita = 38;
        T.drawOrder();
        T.drawTray();
      });
      await p.click('#askb');
      await p.waitForTimeout(150);
      await p.screenshot({ path: L.OUT + t + '-ask.png' });
      const q = await check();
      await p.click('#asks [data-x="4"]');
      await p.waitForTimeout(120);
      await p.screenshot({ path: L.OUT + t + '-asking.png' });
      await p.waitForTimeout(900);
      for (const v of [100, 50, 10]) await p.click('#m' + v);
      await p.waitForTimeout(250);
      await p.screenshot({ path: L.OUT + t + '-play.png' });
      const d = await check();
      await p.click('#askb');
      await p.click('#askn');
      await p.waitForTimeout(450);
      await p.screenshot({ path: L.OUT + t + '-best.png' });
      const m = await check();
      await p.evaluate(() => {
        const S = window.__t.S;
        S.kita = 86;
        S.served = 9;
        S.exact = 7;
        S.gave = 5;
        S.asked = 6;
        S.got = 4;
        window.__t.finish(false);
      });
      await p.waitForTimeout(1800);
      await p.screenshot({ path: L.OUT + t + '-end.png' });
      const e = await check();
      await p.click('#missb');
      await p.waitForTimeout(150);
      await p.screenshot({ path: L.OUT + t + '-misses.png' });
      const f = await check();
      await p.click('#missb');
      await p.evaluate(() => (navigator.canShare = () => false));
      const file = w < 900 ? null : p.waitForEvent('download');
      await p.click('#story');
      if (file) await (await file).saveAs(L.OUT + 'story.jpg');
      else await p.waitForFunction(() => document.querySelector('#card')?.naturalWidth);
      await p.screenshot({ path: L.OUT + t + '-story.png' });
      const g = await check();
      await p.reload();
      await p.click('#free');
      await p.waitForTimeout(700);
      const n = await check();
      await p.screenshot({ path: L.OUT + t + '-free.png' });
      await p.click('#stop');
      await p.waitForTimeout(600);
      const u = await check();
      await p.screenshot({ path: L.OUT + t + '-close.png' });
      console.log(
        t,
        '| start',
        a.join('; ') || 'ok',
        '| ask',
        q.join('; ') || 'ok',
        '| play',
        d.join('; ') || 'ok',
        '| best',
        m.join('; ') || 'ok',
        '| end',
        e.join('; ') || 'ok',
        '| misses',
        f.join('; ') || 'ok',
        '| story',
        g.join('; ') || 'ok',
        '| no timer',
        [...n, ...u].join('; ') || 'ok',
      );
      if ([a, q, d, m, e, f, g, n, u].some((x) => x.length)) failed = 1;
      await c.close();
    }),
    // every line anyone says has to fit beside the faces on small phones
    ...[
      [360, 560],
      [360, 740],
      [390, 664],
    ].map(async ([w, h]) => {
      const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }),
        p = await c.newPage();
      L.watch(p, log, 'lines');
      await p.goto(srv.url);
      await p.waitForLoadState('networkidle');
      await p.click('#start');
      await p.waitForTimeout(700);
      const bad = await p.evaluate(async () => {
        const T = window.__t,
          S = T.S,
          out = [],
          say = document.querySelector('#say'),
          src = await (await fetch('game.js')).text();
        const lines = [
          ...new Set(
            [...src.matchAll(/'([^'\n]{6,60}[.!?])'/g)]
              .map((m) => m[1])
              .filter((t) => /^[A-Z]/.test(t) && !/sticker/.test(t)),
          ),
        ].concat(
          [
            'piso',
            'dos',
            'tres',
            'kwatro',
            'singko',
            'sampu',
            'bente',
            'singkwenta',
            'isang daan',
            'mas maliit',
          ].map((x) => `Meron ka bang ${x}?`),
          ['Kulang po ng ₱1,000.', 'Ayos, sakto! Salamat.', 'Ask for ₱100, then ₱100, give nothing'],
        );
        for (const t of lines) {
          say.textContent = t;
          const r = say.getBoundingClientRect(),
            o = document.querySelector('#order').getBoundingClientRect(),
            faces = [...document.querySelectorAll('#line svg')].map((e) => e.getBoundingClientRect()),
            q = document.createRange();
          q.selectNodeContents(say);
          const k = q.getBoundingClientRect();
          if (
            k.bottom > o.top + 1 ||
            k.right > innerWidth - 12 ||
            faces.some(
              (g) => k.right > g.left + 1 && k.left < g.right && k.bottom > g.top + 2 && k.top < g.bottom - 2,
            )
          )
            out.push(
              t + ' ' + [k.right, k.top, k.bottom, o.top, faces[0].left, faces[0].bottom].map(Math.round),
            );
        }
        say.textContent = 'Ang dami n’yo naman pong tanong.';
        say.className = 'bad';
        S.cur = {
          kind: '',
          total: 150,
          paid: 200,
          cash: [200],
          change: 50,
          pocket: {},
        };
        T.drawOrder();
        S.cur = { ...S.cur, cash: [100, 50, 20, 10, 10, 5, 5, 1, 1, 1, 1, 1] };
        T.drawOrder();
        const k = document.querySelector('#cash').getBoundingClientRect();
        if (
          [...document.querySelectorAll('#cash .pc')].some(
            (e) => e.getBoundingClientRect().right > innerWidth,
          )
        )
          out.push('cash runs off');
        return [lines.length, out];
      });
      console.log(`${w}x${h}`, bad[0] + ' lines', bad[1].join(' | ') || 'all fit');
      if (bad[1].length) failed = 1;
      await c.close();
    }),
  ]);
  if (failed || log.length) process.exitCode = 1;
  console.log(log.length ? log.join('\n') : 'no console errors');
  await b.close();
  srv.close();
})();
