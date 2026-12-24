// Plays every rule of the game with real taps and keys: change, asking, the drawer, special customers, the end of a round.
// Run: node test/rules.js
const L = require('./lib.js');
(async () => {
  const srv = await L.serve(),
    b = await L.launch(),
    log = [],
    res = [];
  const ok = (n, c, x = '') => res.push(`${c ? 'pass' : 'FAIL'} ${n}${c ? '' : ' ' + JSON.stringify(x)}`);
  const open = async (o = {}) => {
    const c = await b.newContext({
        viewport: { width: 390, height: 700 },
        hasTouch: true,
        isMobile: true,
        ...o,
      }),
      p = await c.newPage();
    L.watch(p, log, 'rules');
    await p.goto(srv.url);
    await p.waitForLoadState('networkidle');
    return [c, p];
  };
  const st = (p) =>
    p.evaluate(() => {
      const S = window.__t.S,
        n = {};
      for (const e of document.querySelectorAll('#till [data-v]'))
        n[e.dataset.v] = +e.querySelector('.n').textContent;
      return {
        phase: S.phase,
        t: S.t,
        best: S.show && { give: S.tray.map((x) => x.v), over: !!S.show.over },
        kita: S.kita,
        served: S.served,
        exact: S.exact,
        streak: S.streak,
        gave: S.gave,
        n: S.n,
        asked: S.asked,
        got: S.got,
        lost: S.lost,
        till: { ...S.till },
        shown: n,
        tray: S.tray.map((x) => x.v),
        paid: document.querySelector('#paid').textContent,
        change: S.cur && S.cur.change,
        name: document.querySelector('#name').textContent,
        say: document.querySelector('#say').textContent,
        give: document.querySelector('#give').textContent,
        ask: !document.querySelector('#ask').hidden,
        hint: document.querySelector('#hint').textContent,
      };
    });
  const FULL = { 500: 2, 200: 2, 100: 3, 50: 3, 20: 4, 10: 4, 5: 4, 1: 9 };
  const cust = (p, o = {}, kid = false, till = FULL) =>
    p.evaluate(
      ([o, kid, till]) => {
        const T = window.__t,
          S = T.S;
        S.line[0].kid = kid;
        S.line[0].kind = o.kind || '';
        S.line[0].name = 'Aling Rosa';
        document.querySelector('#name').textContent = 'Aling Rosa';
        S.tray = [];
        S.till = { ...till };
        S.reply = null;
        S.show = null;
        S.cur = {
          kind: '',
          total: 10,
          paid: 20,
          cash: [20],
          change: 10,
          pocket: {},
          small: null,
          say: 'Pabili po.',
          ...o,
        };
        T.drawOrder();
        T.drawTray();
      },
      [o, kid, till],
    );
  const next = async (p) => {
    await p.waitForFunction(() => window.__t.S.cur, null, { timeout: 3000 });
    await p.waitForTimeout(300);
  };
  const T = async (p, ...v) => {
      for (const x of v) await p.tap('#m' + x);
    },
    A = async (p, x) => {
      await p.tap('#askb');
      await p.tap(`#asks [data-x="${x}"]`);
    },
    heard = (p) => p.waitForFunction(() => !window.__t.S.reply, null, { timeout: 2000 }),
    onward = async (p) => {
      await p.waitForTimeout(450);
      await p.tap('#give');
    },
    G = async (p) => {
      await p.tap('#give');
      if (await p.evaluate(() => !!window.__t.S.show)) await onward(p);
    };
  let s;
  await Promise.all([
    (async () => {
      const [c, p] = await open();
      await p.tap('#start');
      await next(p);
      let s; // the drawer
      await cust(p);
      await T(p, 5);
      s = await st(p);
      ok('count drops when money is laid out', s.shown[5] == 3 && s.till[5] == 4, s);
      await p.tap('#laid button');
      s = await st(p);
      ok('and returns when taken back', s.shown[5] == 4, s);
      await T(p, 5, 5);
      await p.tap('#give');
      s = await st(p);
      ok(
        'exact change with a better way: it shows, and the clock waits',
        s.name == 'Correct. Best answer' && s.best && s.say == 'Give ₱10' && s.served == 1 && s.n == 0,
        s,
      );
      await onward(p);
      s = await st(p);
      ok(
        'after a sale: change out, ₱20 in',
        s.till[5] == 2 && s.till[20] == 5 && s.kita == 2 && s.served == 1,
        s,
      );
      await next(p);
      await cust(p, { total: 14, change: 6 }, false, { ...FULL, 1: 1, 5: 1 });
      await T(p, 1);
      s = await st(p);
      ok('last coin gone: shows 0', s.shown[1] == 0, s);
      await p.evaluate(() => document.querySelector('#m1').click());
      s = await st(p);
      ok('cannot lay out more than you have: opens the ask', s.tray.length == 1 && s.ask, s);
      await p.tap('#askx');
      s = await st(p);
      ok('back closes it, tray kept', !s.ask && s.tray.length == 1, s);
      ok('the drawer holds only money', Object.keys(s.shown).join() == '1,5,10,20,50,100,200,500', s);
      await c.close();
    })(),
    (async () => {
      const [c, p] = await open();
      await p.tap('#start');
      await next(p);
      let s; // asking
      await cust(p, { total: 34, paid: 100, cash: [100], change: 66, pocket: { 1: 5 } }, false, {
        ...FULL,
        1: 0,
        5: 0,
      });
      await A(p, 4);
      s = await st(p);
      ok('you ask by name', s.name == 'You' && s.say == 'Meron ka bang kwatro?' && s.asked == 1 && !s.ask, s);
      await p.evaluate(() => document.querySelector('#give').click());
      s = await st(p);
      ok('cannot give before the answer', s.n == 0, s);
      await heard(p);
      s = await st(p);
      ok(
        'they have it: ₱104, change ₱70',
        s.paid == '₱104' && s.change == 70 && s.got == 1 && s.name == 'Aling Rosa',
        s,
      );
      await T(p, 50, 20);
      await p.tap('#give');
      s = await st(p);
      ok(
        'buo: ₱7 profit plus ₱2, and no pause for the best answer',
        s.say == 'Ayos, buo! Salamat.' && s.kita == 9 && !s.best && s.n == 1,
        s,
      );
      ok('their coins are now yours', s.till[1] == 4 && s.till[100] == 4 && s.till[50] == 2, s);
      await next(p);
      await cust(p, { total: 52, paid: 100, cash: [100], change: 48, pocket: { 1: 2 } });
      let k = (await st(p)).kita;
      await A(p, 2);
      await heard(p);
      await T(p, 50);
      await G(p);
      s = await st(p);
      ok('one single bill: bonus ₱5', s.kita == k + 10 + 5, s);
      await next(p);
      await cust(p, { total: 34, paid: 100, cash: [100], change: 66, pocket: {} });
      await A(p, 4);
      await heard(p);
      s = await st(p);
      ok('they do not have it: nothing changes', s.change == 66 && /wala|Ubos/i.test(s.say), s);
      // their cash is usable at once, and goes back with them
      const NONE = { 500: 0, 200: 0, 100: 0, 50: 0, 20: 0, 10: 0, 5: 0, 1: 0 };
      await cust(p, { total: 95, paid: 105, cash: [100, 5], change: 10, pocket: { 5: 1 } }, false, NONE);
      s = await st(p);
      ok('their cash is in the drawer as soon as they pay', s.shown[100] == 1 && s.shown[5] == 1, s);
      await A(p, 5);
      await heard(p);
      s = await st(p);
      ok('what they add is too', s.paid == '₱110' && s.shown[5] == 2, s);
      await cust(p, { total: 40, paid: 105, cash: [100, 5], change: 65, pocket: { 50: 1 } }, false, NONE);
      await T(p, 100, 5);
      await A(p, 50);
      await heard(p);
      s = await st(p);
      ok(
        'a bill they take back leaves the drawer and your change',
        s.paid == '₱55' && s.shown[100] == 0 && s.shown[50] == 1 && s.tray.join() == '5',
        s,
      );
      await cust(p, { total: 94, paid: 105, cash: [100, 5], change: 11 }, false, { ...NONE, 5: 1, 1: 1 });
      await T(p, 5, 5, 1);
      let n0 = (await st(p)).exact;
      await G(p);
      s = await st(p);
      ok(
        'their own coin can be part of their change',
        s.exact == n0 + 1 && s.till[100] == 1 && s.till[5] == 0 && s.till[1] == 0,
        s,
      );
      await next(p);
      await cust(p, { total: 60, paid: 100, cash: [100], change: 40 }, false, NONE);
      await p.tap('#askb');
      await p.tap('#askn');
      await p.waitForTimeout(450);
      await p.tap('#give');
      s = await st(p);
      ok('no sale: their cash goes back', s.till[100] == 0 && s.shown[100] == 0, s);
      await next(p);
      await cust(p, { total: 8, paid: 100, cash: [100], change: 92, pocket: { 20: 1 } });
      await A(p, 'small');
      await heard(p);
      s = await st(p);
      ok(
        'something smaller: ₱100 becomes ₱20',
        s.paid == '₱20' && s.change == 12 && s.say == 'Ay, meron! Eto na lang po.',
        s,
      );
      await A(p, 'small');
      await heard(p);
      s = await st(p);
      ok('but only once', s.paid == '₱20' && s.say == 'Ito lang po talaga.', s);
      await c.close();
    })(),
    (async () => {
      const [c, p] = await open();
      await p.tap('#start');
      await next(p);
      let s; // turning away, kids, carolers, specials
      await cust(p, { kind: 'boss', total: 1, paid: 1000, cash: [1000], change: 999 }, false, {
        ...FULL,
        500: 0,
        200: 0,
        100: 0,
      });
      await T(p, 50);
      await p.tap('#askb');
      await p.tap('#askn');
      s = await st(p);
      ok(
        'nothing works: says so and waits',
        s.lost == 1 && s.n == 0 && s.best && s.say == 'Nothing works here' && s.give == 'Next customer',
        s,
      );
      await p.waitForTimeout(450);
      await p.tap('#give');
      s = await st(p);
      ok('then they go, drawer untouched', s.n == 1 && s.kita == 0 && s.till[50] == 3 && !s.best, s);
      await next(p);
      await cust(p, { total: 34, paid: 100, cash: [100], change: 66, pocket: { 1: 4 } }, false, {
        ...FULL,
        1: 0,
        5: 0,
      });
      await T(p, 50);
      await p.tap('#askb');
      await p.tap('#askn');
      s = await st(p);
      ok(
        'gave up: shows the best answer',
        s.name == 'Best answer' &&
          s.say == 'Ask for ₱4, give ₱70' &&
          s.paid == '₱104' &&
          s.best.give.join() == '50,20',
        s,
      );
      const w = await p.textContent('#why');
      ok(
        'and why',
        w == '₱104 − ₱34 = ₱70Your drawer can’t make ₱66. ₱70 takes 2 pieces. You earn ₱2 extra.',
        w,
      );
      const t0 = s.t;
      await p.evaluate(() => document.querySelector('#m100').click());
      await p.waitForTimeout(700);
      s = await st(p);
      ok('the clock waits and the drawer is locked', s.t == t0 && s.tray.length == 2, s);
      ok('and asking is off', await p.isDisabled('#askb'));
      await p.tap('#give');
      s = await st(p);
      ok('nothing changed hands', s.till[50] == 3 && s.till[100] == 3 && s.till[1] == 0 && s.n == 2, s);
      await next(p);
      await cust(p, { total: 19, change: 1 }, true);
      await T(p, 1);
      await G(p);
      s = await st(p);
      ok('kid gets a real piso', s.exact == 1 && s.till[1] == 8, s);
      await next(p);
      await cust(p, { total: 16, change: 4 }, true);
      await A(p, 1);
      await heard(p);
      s = await st(p);
      ok('kid only has what Mama gave', s.say == 'Ito lang po bigay ni Mama.', s);
      await cust(p);
      await T(p, 20);
      let k = (await st(p)).kita;
      await p.tap('#give');
      s = await st(p);
      ok('too much: they keep ₱10', s.kita == k + 2 - 10 && s.gave == 10, s);
      ok('and the best answer shows', s.say == 'Give ₱10' && s.best.give.join() == '10', s);
      await p.waitForTimeout(450);
      await p.tap('#give');
      s = await st(p);
      ok('the ₱20 you really gave is what left', s.till[20] == 4 && s.till[10] == 4, s);
      await next(p);
      await cust(p);
      await T(p, 5);
      await p.tap('#give');
      s = await st(p);
      ok('too little: told how much', s.say == 'Kulang po ng ₱5.' && s.till[5] == 4, s);
      await T(p, 5);
      await p.evaluate(() => {
        const g = document.querySelector('#give');
        g.click();
        g.click();
        g.click();
      });
      s = await st(p);
      ok('triple tap serves only one', s.served == 3 && s.n == 4 && s.best, s);
      await onward(p);
      await c.close();
    })(),
    (async () => {
      const [c, p] = await open({ hasTouch: false, isMobile: false, viewport: { width: 1100, height: 760 } });
      let s;
      await p.focus('#start');
      await p.keyboard.press('Enter');
      await next(p);
      await cust(p, { total: 34, paid: 100, cash: [100], change: 66, pocket: { 1: 4 } });
      await p.keyboard.press('a');
      s = await st(p);
      ok('keyboard: A opens ask', s.ask, s);
      await p.keyboard.press('4');
      await heard(p);
      s = await st(p);
      ok('keyboard: 4 asks for ₱4', s.change == 70 && !s.ask, s);
      await p.keyboard.press('5');
      await p.keyboard.press('4');
      await p.keyboard.press('Enter');
      s = await st(p);
      ok('keyboard: gives ₱70', s.served == 1 && s.exact == 1 && !s.best, s);
      await next(p);
      await p.keyboard.press('a');
      await p.keyboard.press('Escape');
      s = await st(p);
      ok('Escape closes ask first', !s.ask && s.phase == 'play', s);
      await p.keyboard.press('Escape');
      s = await st(p);
      ok('then pauses', s.phase == 'pause', s);
      await p.waitForTimeout(600);
      await p.click('#start');
      await cust(p, { pocket: { 1: 4 } });
      await p.click('#askb');
      await p.evaluate(() => {
        window.__t.S.t = 59.8;
      });
      await p.waitForTimeout(900);
      s = await st(p);
      ok(
        'time up on a customer: best answer first',
        s.phase == 'play' &&
          s.best &&
          s.best.over &&
          !s.ask &&
          s.say == 'Give ₱10' &&
          s.give == 'See results',
        s,
      );
      await p.keyboard.press('Enter');
      await p.waitForTimeout(1700);
      s = await st(p);
      const e = await p.textContent('#body');
      ok('then the results', s.phase == 'end' && !s.ask && /Asks that worked1 of 1/.test(e), e);
      await p.click('#missb');
      const l = await p.$$eval('#misses li', (a) => a.map((e) => e.textContent));
      ok('the results list what you missed', l.length == 1 && /^Time ran out.*Give ₱10/.test(l[0]), l);
      await p.click('#missb');
      ok('and back', /Asks that worked/.test(await p.textContent('#body')));
      await p.click('#start');
      await p.waitForTimeout(700);
      s = await st(p);
      ok('play again refills the drawer', s.till[1] == 7 && s.asked == 0 && s.phase == 'play', s);
      await c.close();
    })(),
    (async () => {
      const [c, p] = await open();
      await p.tap('#start');
      await next(p);
      let s; // the ₱50 ask, both ways
      await cust(p, { total: 150, paid: 200, cash: [200], change: 50, pocket: { 50: 1 } }, false, {
        ...FULL,
        50: 0,
      });
      ok(
        'you can see what else they have',
        (await p.getAttribute('#has', 'aria-label')) == 'Also has 1 of ₱50',
      );
      await A(p, 50);
      s = await st(p);
      ok('asks for singkwenta', s.say == 'Meron ka bang singkwenta?', s);
      await heard(p);
      s = await st(p);
      ok('₱150 paid with ₱200: +₱50 makes the change ₱100', s.paid == '₱250' && s.change == 100, s);
      await T(p, 100);
      await G(p);
      s = await st(p);
      ok(
        'one ₱100 bill: ₱30 profit plus ₱5, their ₱50 and ₱200 are in the drawer',
        s.kita == 35 &&
          s.till[50] == 1 &&
          s.till[200] == 3 &&
          s.till[100] == 2,
        s,
      );
      await next(p);
      await cust(p, { total: 44, paid: 200, cash: [200], change: 156, pocket: { 50: 1 } });
      await A(p, 50);
      await heard(p);
      s = await st(p);
      ok(
        '₱44 paid with ₱200: they swap it for the ₱50',
        s.paid == '₱50' && s.change == 6 && s.say == 'Ay, meron! Eto na lang po.',
        s,
      );
      await A(p, 200 / 2);
      await heard(p);
      s = await st(p);
      ok('no ₱100 on them: says so', s.paid == '₱50', s);
      await T(p, 5, 1);
      await G(p);
      s = await st(p);
      ok('the ₱200 went back to them, the ₱50 is yours', s.till[200] == 2 && s.till[50] == 4, s);
      await next(p);
      let k = (await st(p)).kita;
      await cust(p, { total: 20, paid: 100, cash: [100], change: 80, pocket: { 20: 1 } });
      await A(p, 20);
      await heard(p);
      s = await st(p);
      ok(
        '₱20 for ₱20: nothing to give back',
        s.paid == '₱20' && s.change == 0 && s.give == 'Give nothing',
        s,
      );
      await G(p);
      s = await st(p);
      ok('sakto: bonus ₱5', s.kita == k + 4 + 5 + 1, [s, k]);
      await next(p);
      await cust(p, { total: 44, paid: 100, cash: [100], change: 56, pocket: { 100: 1 } });
      await A(p, 100);
      await heard(p);
      s = await st(p);
      ok('asking for the bill already on the counter', s.paid == '₱100' && s.say == 'Ayan na nga po.', s);
      await cust(p, { total: 12, paid: 50, cash: [50], change: 38, pocket: { 10: 1, 1: 2 } });
      await A(p, 10);
      await heard(p);
      await A(p, 2);
      await heard(p);
      s = await st(p);
      ok('two asks add up to the exact price: the ₱50 goes back', s.paid == '₱12' && s.change == 0, s);
      await cust(p, {
        kind: 'boss',
        total: 1,
        paid: 1000,
        cash: [1000],
        change: 999,
        pocket: { 1: 1 },
      });
      await A(p, 1);
      await heard(p);
      s = await st(p);
      ok(
        'the ₱1,000 customer had a piso after all',
        s.paid == '₱1' && s.change == 0 && s.say == 'Ay, meron pala!',
        s,
      );
      const g = await p.evaluate(() => {
        const T = window.__t,
          S = T.S,
          c = { n: 0, bad: [], easy: [], none: 0, short: 0, p150: 0, ms: 0 };
        for (let i = 0; i < 2000; i++) {
          S.till = {
            500: 1,
            200: i % 3,
            100: i % 4,
            50: i % 3,
            20: (i >> 2) % 4,
            10: (i >> 3) % 4,
            5: (i >> 1) % 3,
            1: 1 + ((i >> 4) % 5),
          };
          const p = { kid: i % 5 == 0, kind: i % 40 == 9 ? 'boss' : '' },
            t0 = performance.now(),
            o = T.deal(p);
          c.ms = Math.max(c.ms, performance.now() - t0);
          const s = (a) => a.reduce((x, y) => x + y, 0),
            a = T.solve(o);
          c.n++;
          if (s(o.cash) - o.total != o.change || o.change < 0 || o.paid != s(o.cash)) c.bad.push(o);
          if (o.total == 150 && o.paid == 200) c.p150++;
          if (!T.makes(o)) c.short++;
          if (!o.kind && !T.hard(o)) c.easy.push(o);
          if (!a) c.none++;
          else if (
            s(a.give) != s(a.cash) - o.total ||
            a.give.some((v) => a.give.filter((w) => w == v).length > T.drawer(a.cash)[v])
          )
            c.bad.push(a);
        }
        return c;
      });
      ok('2,000 made-up customers: sums right', !g.bad.length, g.bad[0]);
      ok('none of them is easy', g.easy.length < 10, [g.easy.length, g.easy[0]]);
      ok('nearly all have an answer', g.none < 20, g.none);
      ok('₱150 paid with ₱200 shows up', g.p150 > 4, g.p150);
      ok('a customer is ready in under 50 ms', g.ms < 50, g.ms);
      console.log('customers', JSON.stringify({ ...g, bad: g.bad.length, easy: g.easy.length }));
      await c.close();
    })(),
    (async () => {
      const [c, p] = await open({ reducedMotion: 'reduce' });
      let s;
      await p.tap('#start');
      await next(p);
      s = await st(p);
      await cust(p, { pocket: { 1: 1 }, total: 19, change: 1 });
      await A(p, 1);
      await heard(p);
      s = await st(p);
      ok('works with motion off', s.change == 2, s);
      await c.close();
    })(),
    (async () => {
      const c = await b.newContext({ viewport: { width: 390, height: 700 } }),
        p = await c.newPage();
      L.watch(p, log, 'nostore');
      await p.addInitScript(() =>
        Object.defineProperty(window, 'localStorage', {
          get() {
            throw new Error('blocked');
          },
        }),
      );
      await p.goto(srv.url);
      await p.click('#start');
      await next(p);
      await p.click('#askb');
      await p.click('#asks [data-x="1"]');
      await heard(p);
      const s = await st(p);
      ok('works with storage blocked', s.phase == 'play' && s.asked == 1, s);
      await c.close();
    })(),
    (async () => {
      const [c, p] = await open();
      await p.tap('#start');
      await next(p); // the hint shows only until the first ask
      const h = await p.evaluate(() => {
        const T = window.__t,
          S = T.S;
        S.till = { ...T.FLOAT, 1: 0, 5: 0 };
        S.line[0] = { id: 1, name: 'Mang Ben', kid: false, kind: '', tone: 1 };
        const seen = [];
        for (let i = 0; i < 40 && seen.length < 1; i++) {
          T.serveNext();
          if (!T.makes(S.cur)) seen.push(document.querySelector('#hint').textContent);
        }
        return seen;
      });
      ok('first time you are short, it points to Ask', h[0] == 'Short on coins? Tap Ask', h);
      await c.close();
    })(),
    (async () => {
      // no timer, and the story picture
      const [c, p] = await open();
      await p.addInitScript(() => {
        navigator.canShare = () => !window.noShare;
        window.copied = [];
        Object.defineProperty(navigator, 'clipboard', {
          value: {
            writeText: (t) =>
              window.noCopy ? new Promise(() => {}) : (window.copied.push(t), Promise.resolve()),
          },
        });
        navigator.share = async (d) => {
          window.first = window.copied.length;
          window.shared = d;
        };
      });
      await p.reload();
      await p.tap('#free');
      await next(p);
      await p.evaluate(() => {
        window.__t.S.t = 500;
      });
      await p.waitForTimeout(200);
      let s = await st(p);
      ok('no timer: the round goes on past a minute', s.phase == 'play' && !s.best, s);
      ok('the clock is hidden', !(await p.isVisible('#time')) && (await p.isVisible('#stop')));
      const stuck = await p.evaluate(() => {
        const T = window.__t,
          S = T.S;
        let bad = 0;
        for (let i = 0; i < 400; i++) {
          const a = T.solve(S.cur);
          if (a) {
            S.till = T.drawer(a.cash);
            for (const v of a.give) S.till[v]--;
          } else bad++;
          S.n++;
          T.serveNext();
        }
        return bad;
      });
      ok('no timer: 400 customers in, there is always an answer', stuck == 0, stuck);
      // close it while a miss is on show
      await cust(p);
      await p.click('#askb');
      await p.click('#askn');
      await p.tap('#stop');
      ok('Close asks first', (await p.textContent('#free')) == 'Close the store');
      await p.waitForTimeout(600);
      await p.evaluate(() => {
        window.__t.S.kita = 9999;
      });
      await p.tap('#free');
      ok('then shows the results', /Earned with no timer/.test(await p.textContent('#body')));
      ok('it leaves your best alone', !(await p.evaluate(() => localStorage.getItem('sukli-best3'))));
      await p.tap('#story');
      await p.waitForFunction(() => window.shared);
      const f = await p.evaluate(async () => {
        const { files, ...rest } = window.shared,
          b = await createImageBitmap(files[0]);
        return [files.length, files[0].type, b.width, b.height, Object.keys(rest).length];
      });
      ok('Share story hands over one picture and nothing else', f.join() == '1,image/jpeg,1080,1920,0', f);
      const link = await p.evaluate(() => [window.first, window.copied[0]]);
      ok('the link is copied before the menu opens', link.join() == '1,https://sukli.bysnstudio.com', link);
      ok('and the player is told', /^Link copied/.test(await p.textContent('#tip')));
      await p.evaluate(() => {
        window.noCopy = true;
        window.shared = null;
      });
      await p.tap('#story');
      await p.waitForFunction(() => window.shared);
      ok('a stuck copy does not stop the share', /^Add sukli/.test(await p.textContent('#tip')));
      await p.evaluate(() => {
        window.noCopy = false;
        window.noShare = true;
      });
      await p.tap('#story');
      await p.waitForFunction(() => document.querySelector('#card')?.naturalWidth == 1080);
      ok('with no share menu, the picture is shown to save', await p.isVisible('#card'));
      await p.tap('#missb');
      ok('and back to the results', /Earned with no timer/.test(await p.textContent('#body')));
      await p.tap('#start');
      await next(p);
      s = await p.evaluate(() => [window.__t.S.free, document.querySelector('#why').hidden]);
      ok('play again stays on no timer, with a clear counter', s[0] && s[1], s);
      await p.tap('#stop');
      await p.waitForTimeout(600);
      await p.tap('#free');
      await p.tap('#day');
      await next(p);
      ok('the regular round has its clock back', await p.isVisible('#time'));
      await c.close();
    })(),
    (async () => {
      // the daily round
      const [c, p] = await open({
        permissions: ['clipboard-read', 'clipboard-write'],
        hasTouch: false,
        isMobile: false,
      });
      const line = (day) =>
        p.evaluate((day) => {
          const T = window.__t;
          T.open(day);
          return JSON.stringify(
            T.S.queue.map(({ p, o }) => [p.name, p.kid, p.tone, o.total, o.cash, o.pocket, o.say]),
          );
        }, day);
      const a = await line(7);
      await line(0);
      ok('a day always brings the same customers', a == (await line(7)) && JSON.parse(a).length == 40);
      ok('another day brings others', a != (await line(8)));
      const q = await p.evaluate(() => {
        const T = window.__t,
          t0 = performance.now(),
          left = [];
        for (let d = 1; d <= 30; d++) {
          T.open(d);
          left.push(JSON.stringify(T.S.till) == JSON.stringify(T.FLOAT));
        }
        return [left.every(Boolean), (performance.now() - t0) / 30];
      });
      ok('it starts with a full drawer, in under 250 ms', q[0] && q[1] < 250, q);
      await p.reload();
      ok('the start screen offers it', (await p.textContent('#day')) == 'Play the daily round');
      await p.click('#day');
      await next(p);
      const d = await p.evaluate(() => [window.__t.S.daily, window.__t.dayNo()]);
      ok('it plays today', d[0] == d[1], d);
      await cust(p);
      await p.keyboard.press('3');
      await p.keyboard.press('Enter');
      await next(p);
      await cust(p);
      await p.keyboard.press('4');
      await p.keyboard.press('Enter');
      await p.waitForTimeout(450);
      await p.keyboard.press('Enter');
      await p.evaluate(() => window.__t.finish());
      await p.waitForTimeout(1700);
      ok('the end offers to share', (await p.textContent('#start')) == 'Share result');
      await p.click('#start');
      await p.waitForFunction(() => document.querySelector('#start').textContent == 'Copied', null, {
        timeout: 2000,
      });
      const text = await p.evaluate(() => navigator.clipboard.readText());
      ok('what gets shared', text == `Sukli daily ${d[0]}: −₱6\n🟩🟨\nhttps://sukli.bysnstudio.com`, text);
      await p.reload();
      ok('one try a day', (await p.textContent('#day')) == 'Share daily');
      await p.evaluate(() => {
        const now = Date.now;
        Date.now = () => now() + 864e5;
      });
      await p.click('#start');
      await p.evaluate(() => window.__t.finish());
      await p.waitForTimeout(1700);
      ok('and a new one tomorrow', (await p.textContent('#day')) == 'Daily round');
      await c.close();
    })(),
  ]);
  if (log.length || res.some((r) => r.startsWith('FAIL'))) process.exitCode = 1;
  console.log(
    res.filter((r) => r.startsWith('FAIL')).join('\n') || 'all passed',
    `(${res.filter((r) => r.startsWith('pass')).length} of ${res.length})`,
  );
  console.log(log.length ? log.join('\n') : 'no console errors');
  await b.close();
  srv.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
