// How hard is the game? Four kinds of player go through 60 rounds each on a sped-up clock. They see what a person sees:
// the order, the drawer and what else the customer has. Run: node test/balance.js [rounds] [daily]
const L = require('./lib.js');
const PLAYERS = {
  first: [5.0, 0.8, 0.15, 0],
  average: [3.2, 0.55, 0.08, 0],
  good: [2.2, 0.4, 0.04, 1],
  pro: [1.2, 0.28, 0.02, 1],
}; // think, per tap, slip chance, goes for "buo"
const DAILY = process.argv[3] == 'daily';
const ROUNDS = +process.argv[2] || 60;
const CLOCK = () => {
  let now = 0,
    raf = [],
    tm = [],
    n = 0;
  performance.now = () => now;
  window.requestAnimationFrame = (f) => {
    raf.push(f);
    return ++n;
  };
  window.setTimeout = (f, ms = 0) => {
    tm.push([now + ms, f]);
    return ++n;
  };
  window.__step = (ms) => {
    now += ms;
    const due = tm.filter((t) => t[0] <= now);
    tm = tm.filter((t) => t[0] > now);
    due.forEach((t) => t[1]());
    const q = raf;
    raf = [];
    q.forEach((f) => f(now));
  };
  window.AudioContext = undefined;
  window.webkitAudioContext = undefined;
  Element.prototype.animate = () => ({});
};
const PLAY = ([think, tap, err, clever, rounds, daily]) => {
  const T = window.__t,
    q = (s) => document.querySelector(s),
    out = [],
    bad = [],
    ASK = [1, 2, 3, 4, 5, 10, 20, 50, 100],
    DEN = [500, 200, 100, 50, 20, 10, 5, 1];
  // what they would hand back after this ask, given what the customer shows
  const can = (o, x) => {
    const n = T.swap(o, x);
    return n && !n.same && T.fewest(worth(n.cash) - o.total, T.drawer(n.cash));
  };
  // no single ask works: one that opens the way for a second
  const pair = (o) =>
    ASK.find((x) => {
      const n = T.swap(o, x);
      return n && !n.same && ASK.some((y) => can({ ...o, cash: n.cash, pocket: n.pocket }, y));
    });
  const worth = (o) => o.reduce((s, v) => s + v, 0);
  for (let r = 0; r < rounds; r++) {
    if (daily) T.open(r + 1);
    else q('#start').click();
    let plan = null,
      cur = null,
      steps = 0;
    const c = { f1: 0, h1: 0, by: {}, need: 0, all: 0, ask: 0, hit: 0, over: 0, sorry: 0, buo: 0, stuck: 0 };
    let value = null;
    const stock = () =>
      Object.fromEntries(
        [...document.querySelectorAll('#till [data-v]')].map((b) => [
          b.dataset.v,
          +b.querySelector('.n').textContent,
        ]),
      );
    while (T.S.phase == 'play' && steps++ < 9000) {
      const S = T.S;
      for (const v in S.till) if (S.till[v] < 0) bad.push('drawer below zero ' + v);
      if (S.show) {
        const missed = !q('#name').textContent.startsWith('Correct');
        q('#give').click();
        if (!S.show) {
          plan = null;
          if (missed) c.miss = (c.miss || 0) + 1;
        }
        window.__step(33);
        continue;
      }
      if (S.cur && !S.reply && S.cur !== cur) {
        cur = S.cur;
        const o = cur;
        if (!T.makes(o) && !T.solve(o)) c.none = (c.none || 0) + 1;
        const tot = +q('#total').textContent.replace(/[₱,]/g, ''),
          paid = +q('#paid').textContent.replace(/[₱,]/g, '');
        if (tot + o.change != paid || paid != worth(o.cash) || o.change < 0)
          bad.push('sums ' + JSON.stringify(o));
        if (!o.kind || o.kind == 'boss') {
          c.all++;
          if (!T.makes(o)) {
            c.need++;
            if (!o.kind && !S.line[0].kid) {
              c.adult = (c.adult || 0) + 1;
              if (
                !ASK.some((x) => T.can(o, x)) &&
                ![20, 50, 100, 200].some(
                  (b) => b >= o.total && b < o.cash[0] && T.fewest(b - o.total, T.drawer([b])),
                )
              )
                c.dead = (c.dead || 0) + 1;
            }
          }
        }
        plan = {
          at: S.t + think * (o.kind ? 1.5 : 1) * (0.75 + Math.random() * 0.5),
          q: null,
          tried: [],
        };
      }
      if (S.cur && !S.reply && plan && S.t >= plan.at) {
        const o = S.cur,
          kid = S.line[0].kid,
          st = stock();
        if (plan.q && plan.q.length) {
          q('#m' + plan.q.shift()).click();
          plan.at = S.t + tap * (0.8 + Math.random() * 0.4);
        } else if (plan.q) {
          const before = S.cur,
            sum = worth(S.tray.map((p) => p.v));
          if (o.asked && o.change % 10 == 0 && o.change) c.buo++;
          q('#give').click();
          if (T.S.show) plan = null;
          else if (T.S.cur === before) {
            plan.q = null;
            q('#clr').click();
            plan.at = S.t + 1.2;
          } else plan = null;
        } else {
          // decide
          const direct = T.fewest(o.change, st),
            best = ASK.filter((x) => !plan.tried.includes(x))
              .map((x) => [x, can(o, x)])
              .filter((a) => a[1])
              .sort((a, b) => a[1].length - b[1].length || a[0] - b[0])[0];
          if (!direct && !plan.mull) {
            plan.mull = 1;
            plan.at = S.t + think * 0.6;
            continue;
          }
          const go = (x) => {
            plan.tried.push(x);
            c.ask++;
            plan.f = !direct && !kid && !o.kind && plan.tried.length == 1;
            if (plan.f) c.f1++;
            plan.x = x;
            const g = S.got;
            q('#askb').click();
            q(`#asks [data-x="${x}"]`).click();
            plan.at = S.t + 0.6 + tap * 2 + think * 0.5;
            plan.chk = g;
          };
          if (plan.chk != null) {
            if (S.got > plan.chk) {
              c.hit++;
              if (plan.f) c.h1++;
              c.by[plan.x] = (c.by[plan.x] || 0) + 1;
            }
            plan.chk = null;
          }
          if (
            direct &&
            !(
              clever &&
              !plan.tried.length &&
              !kid &&
              best &&
              best[1].length < 2 &&
              direct.length - best[1].length >= 2
            )
          ) {
            let l = direct;
            if (Math.random() < err && st[5] && l.length) l = [...l, 5];
            plan.q = l;
            plan.at = S.t + tap;
            continue;
          }
          const two = !best && !direct && !plan.tried.length && think < 3 && pair(o);
          if (two) {
            go(two);
            continue;
          }
          if (best && plan.tried.length < 2) {
            go(best[0]);
            continue;
          }
          if (
            !plan.tried.includes('small') &&
            o.cash.length == 1 &&
            o.cash[0] >= 100 &&
            plan.tried.length < 3
          ) {
            go('small');
            continue;
          }
          let over = null;
          for (let x = 1; x <= 30 && !over; x++) over = T.fewest(o.change + x, st);
          if (over) {
            c.over++;
            plan.q = over;
            continue;
          }
          c.sorry++;
          q('#askb').click();
          q('#askn').click();
          plan = null;
        }
      }
      window.__step(33);
    }
    const S = T.S;
    out.push({ kita: S.kita, served: S.served, c, end: S.till });
    for (let i = 0; i < 45; i++) window.__step(33);
    if (!q('#panel h2') || q('#panel').inert) bad.push('no result screen');
  }
  return { out, bad };
};
(async () => {
  const srv = await L.serve(),
    b = await L.launch(),
    log = [];
  const res = await Promise.all(
    Object.entries(PLAYERS).map(async ([name, a]) => {
      const c = await b.newContext({ viewport: { width: 390, height: 700 } }),
        p = await c.newPage();
      L.watch(p, log, name);
      await p.addInitScript(CLOCK);
      await p.goto(srv.url);
      const r = await p.evaluate(PLAY, [...a, ROUNDS, DAILY]);
      await c.close();
      return [name, r];
    }),
  );
  const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1],
    pct = (a, k) => [...a].sort((x, y) => x - y)[Math.floor(a.length * k)],
    sum = (o, k) => o.reduce((s, x) => s + (x.c[k] || 0), 0);
  for (const [n, { out, bad }] of res) {
    const k = out.map((o) => o.kita),
      R = out.length;
    console.log(
      n.padEnd(8),
      `served ${med(out.map((o) => o.served))}`,
      `| earned ${pct(k, 0.2)} ${pct(k, 0.5)} ${pct(k, 0.8)} max ${Math.max(...k)}`,
      `| cannot make change ${Math.round((100 * sum(out, 'need')) / sum(out, 'all'))}%`,
      `| per round: asks ${(sum(out, 'ask') / R).toFixed(1)}, worked ${Math.round((100 * sum(out, 'hit')) / Math.max(1, sum(out, 'ask')))}%, buo ${(sum(out, 'buo') / R).toFixed(1)}, overpaid ${(sum(out, 'over') / R).toFixed(1)}, turned away ${(sum(out, 'sorry') / R).toFixed(1)}, best answer shown ${(sum(out, 'miss') / R).toFixed(1)}`,
      `| no answer at all ${(sum(out, 'none') / R).toFixed(2)} a round`,
      `| short, grown-up, first ask worked ${Math.round((100 * sum(out, 'h1')) / Math.max(1, sum(out, 'f1')))}%`,
      `| no question could fix ${Math.round((100 * sum(out, 'dead')) / Math.max(1, sum(out, 'adult')))}%`,
      '| worked by amount ' +
        Object.entries(
          out.reduce((a, o) => {
            for (const k in o.c.by) a[k] = (a[k] || 0) + o.c.by[k];
            return a;
          }, {}),
        )
          .map((e) => e.join(':'))
          .join(' '),
      bad.length ? 'BAD ' + bad.length + ' ' + bad[0] : '| sums ok',
    );
  }
  console.log(log.length ? log.slice(0, 5).join('\n') : 'no errors');
  await b.close();
  srv.close();
})();
