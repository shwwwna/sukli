// Sukli: one minute behind the counter of a sari-sari store.
//
// S holds the whole round. S.cur is the customer at the counter, S.line the people waiting,
// S.till the drawer, S.tray the change laid out so far and S.show the best answer when yours wasn't it. Money is a number (500 to 1).

// Everything about a customer is drawn with rnd, so the daily round can swap in a seeded one.
let rnd = Math.random;
const $ = (s) => document.querySelector(s),
  pick = (a) => a[(rnd() * a.length) | 0],
  between = (a, b) => a + Math.floor(rnd() * (b - a + 1)),
  clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const LEN = 60,
  peso = (n) => (n < 0 ? '−' : '') + '₱' + Math.abs(n).toLocaleString('en-PH');

/* money */
const TILL = [500, 200, 100, 50, 20, 10, 5, 1],
  src = (v) => (v < 50 ? 'c' : 'n') + v + '.webp',
  pic = (v) => `<img src="${src(v)}" alt=""${v >= 50 ? ' class="bill"' : ''} draggable="false">`;
const size = (v, H) => {
  const h = H * (v >= 50 ? 0.76 : { 1: 0.78, 5: 0.84, 10: 0.89, 20: 0.96 }[v]);
  return [h * (v >= 50 ? 2.4264 : 1), h];
};
/** left edge of each piece: like pieces overlap closely, and all of them squeeze to fit the width */
function spread(vals, H, room) {
  const d = vals.map((v) => size(v, H)),
    x = [];
  let at = 0;
  vals.forEach((v, i) => {
    x.push(at);
    const n = vals[i + 1];
    at += d[i][0] * (n === v ? (v >= 50 ? 0.13 : 0.32) : v >= 50 ? (n >= 50 ? 0.42 : 0.9) : 0.94);
  });
  const last = x.length - 1,
    k = last > 0 && x[last] + d[last][0] > room ? Math.max(0, (room - d[last][0]) / x[last]) : 1;
  return vals.map((v, i) => ({ v, x: x[i] * k, w: d[i][0], h: d[i][1] }));
}

/* people */
const TONE = ['#c7d8ce', '#e2d5bf', '#c9d4df', '#e3cdc6', '#d3cfe0', '#dcdcc4'];
const GROWN = [
    'Aling Rosa',
    'Mang Ben',
    'Lola Caring',
    'Kuya Jun',
    'Ate Liza',
    'Mang Tonyo',
    'Aling Cora',
    'Tita Baby',
    'Lolo Pidong',
    'Kuya Marlon',
  ],
  KIDS = ['Totoy', 'Nene', 'Bong', 'Ging'];
const mouth = (c) =>
  `M-7.500 ${(7.5 - c * 0.25).toFixed(1)}Q0 ${(7.5 + c).toFixed(1)} 7.500 ${(7.5 - c * 0.25).toFixed(1)}`;
const face = (p, c) =>
  `<svg viewBox="-25 -25 50 50"><g transform="scale(${p.kid ? 0.84 : 1})"><circle r="24" fill="${TONE[p.tone]}"/><g fill="#14201b"><circle cx="-8" cy="-4" r="2.500"/><circle cx="8" cy="-4" r="2.500"/></g><g fill="none" stroke="#14201b" stroke-width="2.200" stroke-linecap="round"><path class="mo" d="${mouth(c)}"/><path class="br" d="M-12.500-11.500L-5-9M12.500-11.500L5-9" opacity="0"/></g></g></svg>`;

/* the drawer: what you open the day with. A customer's cash is yours to use as soon as they pay. */
const FLOAT = { 500: 1, 200: 1, 100: 3, 50: 2, 20: 3, 10: 4, 5: 3, 1: 7 };
/* what you can ask for, and how you say it */
const WORD = {
    1: 'piso',
    2: 'dos',
    3: 'tres',
    4: 'kwatro',
    5: 'singko',
    10: 'sampu',
    20: 'bente',
    50: 'singkwenta',
    100: 'isang daan',
    small: 'mas maliit',
  },
  ASK = [1, 2, 3, 4, 5, 10, 20, 50, 100];

/* state */
const fresh = () => ({
  till: { ...FLOAT },
  asked: 0,
  got: 0,
  lost: 0,
  reply: null,
  phase: 'start',
  t: 0,
  kita: 0,
  n: 0,
  served: 0,
  exact: 0,
  streak: 0,
  gave: 0,
  tray: [],
  line: [],
  cur: null,
  wait: 0,
  boss: 0,
  show: null,
  misses: [],
  daily: 0,
  free: false, // no timer: customers keep coming until you close the store
  queue: [],
  marks: '',
  top: false,
  card: null, // the story picture, once the round is over
});
let S = fresh(),
  best = 0,
  mute = false,
  id = 0,
  guard = 0,
  knows = false,
  today = null; // the last daily round played: its number, what it earned and how each customer went
try {
  best = +localStorage.getItem('sukli-best3') || 0;
  mute = localStorage.getItem('sukli-mute') == '1';
  knows = localStorage.getItem('sukli-asked') == '1';
  today = JSON.parse(localStorage.getItem('sukli-day'));
} catch {}
const keep = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {}
};

/* orders */
const CASH = [500, 200, 100, 50, 20, 10, 5, 1];
const sum = (a) => a.reduce((x, y) => x + y, 0);
/* totals that are one good ask away from a single bill: ₱150 paid with ₱200, "Meron ka bang singkwenta?", hand back ₱100 */
const NEAR = [
  [150, 200],
  [150, 200],
  [150, 200],
  [120, 200],
  [170, 200],
  [70, 100],
  [110, 200],
  [60, 100],
  [105, 200],
  [85, 100],
];
function order(p) {
  if (p.kind == 'boss')
    return {
      kind: 'boss',
      total: 1,
      paid: 1000,
      cash: [1000],
      change: 999,
      say: 'Wala po akong barya.',
    };
  let total,
    cash,
    say = p.kid
      ? 'Pabili raw po, sabi ni Mama.'
      : pick(['Pabili po.', 'Pagbilhan po.', 'Tao po! Pabili po.', 'Eto po ang bayad.']);
  const near = !p.kid && rnd() < 0.25 && pick(NEAR);
  if (near) {
    total = near[0];
    cash = [near[1]];
  } else {
    do total = between(21, 129);
    while (total % 10 == 0);
    const fits = [50, 100, 200, 500].filter((b) => b > total);
    cash = [fits[rnd() < 0.5 ? Math.min(1, fits.length - 1) : 0]];
    const r = total % 10;
    if (rnd() < 0.25 && (r == 5 || r == 1 || r == 2)) {
      cash = [...cash, ...(r == 5 ? [5] : Array(r).fill(1))];
      say = `May dagdag po na ₱${r}.`;
    }
  }
  const paid = sum(cash);
  return { kind: '', total, paid, cash, change: paid - total, say };
}
/** the fewest pieces that make an amount from a limited stock, or null when it can't be done */
function fewest(amount, stock) {
  const dead = new Set(),
    go = (i, left) => {
      if (!left) return [];
      if (i == CASH.length || dead.has(i * 1e4 + left)) return null;
      const v = CASH[i];
      for (let n = Math.min(stock[v] || 0, Math.floor(left / v)); n >= 0; n--) {
        const r = go(i + 1, left - n * v);
        if (r) return [...Array(n).fill(v), ...r];
      }
      dead.add(i * 1e4 + left);
      return null;
    };
  return go(0, amount);
}
const ENDLESS = Object.fromEntries(CASH.map((v) => [v, 99]));
/** what lies on the counter once they add more. A big bill that is no longer needed goes back to them. */
function paying(o, got) {
  const cash = [...o.cash, ...got].sort((a, b) => b - a);
  while (cash.length > 1 && sum(cash) - cash[0] >= o.total) cash.shift();
  return cash;
}
/** everything you can hand out while this cash lies on the counter. S.till itself takes it in when the sale is done. */
function drawer(cash = []) {
  const all = { ...S.till };
  for (const v of cash) if (v in all) all[v]++;
  return all;
}
/** the change you would owe if they had the amount you ask for */
const after = (o, x) => sum(paying(o, fewest(x, ENDLESS))) - o.total;
/** the pieces to hand back if they had the amount you ask for, or null when that can't be done */
const can = (o, x) => fewest(after(o, x), drawer(paying(o, fewest(x, ENDLESS))));
/** can this customer be given exact change right now? */
const makes = (o) => !o.change || fewest(o.change, drawer(o.cash));
/** what happens when they are asked for an amount: null when they don't have it or it changes nothing */
function swap({ cash, total, pocket }, x) {
  let got = null;
  if (x != 'small') got = fewest(x, pocket);
  else for (const b of [20, 50, 100, 200]) if (!got && b >= total && b < cash[0]) got = fewest(b, pocket);
  if (!got) return null;
  const now = paying({ cash, total }, got);
  if (sum(now) == sum(cash)) return { got, same: true };
  const back = [...cash, ...got],
    k = { ...pocket };
  for (const v of got) k[v]--;
  for (const v of now) back.splice(back.indexOf(v), 1);
  for (const v of back) k[v] = (k[v] || 0) + 1;
  return { got, back, cash: now, total, pocket: k };
}
/** "buo": you asked, and now there is one single piece to hand back, or nothing at all. A round amount is good too. */
const buoFor = (asked, change, n) => (!asked || change % 10 ? 0 : n < 2 ? 5 : 2);
/** the answer that earns the most, knowing what they carry: at most two questions, then the fewest pieces */
function solve(o) {
  let top = null;
  const look = (at, asks) => {
    const change = sum(at.cash) - o.total,
      give = fewest(change, drawer(at.cash));
    if (give) {
      const pay = buoFor(asks.length, change, give.length),
        rank = pay * 1e4 - asks.length * 100 - give.length;
      if (!top || rank > top.rank) top = { asks, give, cash: at.cash, pocket: at.pocket, change, pay, rank };
    }
    if (asks.length < 2)
      for (const x of [...ASK, 'small']) {
        const next = swap(at, x);
        if (next && !next.same) look(next, [...asks, x]);
      }
  };
  look({ cash: o.cash, total: o.total, pocket: o.pocket || {}, ...o.first }, []);
  return top;
}
/** is it better than what you did? It earns more, or as much with fewer questions or pieces and no more of either */
function beats(a, pay, asks, pieces) {
  if (!a || a.pay != pay) return !!a && a.pay > pay;
  const q = a.asks.length,
    n = a.give.length;
  return q <= asks && n <= pieces && (q < asks || n < pieces);
}
const tell = (a) =>
  a
    ? (a.asks.length
        ? `Ask for ${a.asks.map((x) => (x == 'small' ? 'less' : peso(x))).join(', then ')}, `
        : '') + `${a.asks.length ? 'give' : 'Give'} ${a.change ? peso(a.change) : 'nothing'}`
    : 'Nothing works here';
/** why that is the best answer: the sum, then the reason. Reads the drawer and the cash as they first were. */
function why(o, a) {
  const cash = o.first ? o.first.cash : o.cash,
    owed = sum(cash) - o.total,
    direct = fewest(owed, drawer(cash)),
    n = (l) => (l == 1 ? '1 piece' : l + ' pieces');
  if (!a)
    return [
      `${peso(sum(cash))} − ${peso(o.total)} = ${peso(owed)}`,
      `Your drawer can’t make ${peso(owed)}, and nothing they have fixes it.`,
    ];
  const paid = sum(a.cash),
    math = `${peso(paid)} − ${peso(o.total)} = ${peso(a.change)}`,
    bonus = a.pay ? ` You earn ${peso(a.pay)} extra.` : '',
    now = a.change ? `${peso(a.change)} takes ${n(a.give.length)}.` : 'Now there is no change to give.';
  if (!a.asks.length) return [math, `Your drawer can make it in ${n(a.give.length)}. No need to ask.`];
  const back = cash.find((v) => !a.cash.includes(v));
  return [
    math,
    (direct
      ? `Without asking, ${peso(owed)} takes ${n(direct.length)}. `
      : `Your drawer can’t make ${peso(owed)}. `) +
      (back ? `They take back the ${peso(back)}. ` : '') +
      now +
      bonus,
  ];
}
/** no easy ones: the change takes at least five pieces, or the drawer can't make it until you ask */
const hard = (o) => (fewest(o.change, drawer(o.cash)) || { length: 9 }).length > 4;
/** the next customer: always hard, and always with an answer unless the drawer is nearly bare */
function deal(p) {
  let o;
  for (let i = 0; i < 80; i++) {
    o = pockets(order(p), p);
    if ((o.kind || hard(o)) && Object.values(o.pocket).filter(Boolean).length < 6 && (makes(o) || solve(o)))
      break;
  }
  return o;
}
/** makes sure a pocket can cover an amount */
function carry(k, x) {
  const need = {};
  for (const v of fewest(x, ENDLESS)) need[v] = (need[v] || 0) + 1;
  for (const v in need) k[v] = Math.max(k[v] || 0, need[v]);
}
/** gives them what fixes this order with one ask, or else with two, if anything can */
function rescue(o) {
  const one = ASK.find((x) => can(o, x));
  if (one) carry(o.pocket, one);
  else
    for (const x of ASK)
      for (const y of ASK)
        if (can({ ...o, cash: paying(o, fewest(x, ENDLESS)) }, y)) {
          carry(o.pocket, x);
          carry(o.pocket, y);
          return o;
        }
  return o;
}
/** what else they carry. A clever ask works more often than not, and when the drawer can't cover the change they nearly always hold something that fixes it, if anything can. */
function pockets(o, p) {
  const plain = !o.kind,
    k = (o.pocket = plain
      ? {
          1: pick([0, 1, 2, 3, 4, 5]),
          5: pick([0, 0, 1, 1, 2]),
          10: pick([0, 1, 1, 2]),
          20: pick([0, 0, 1, 1]),
          50: pick([0, 0, 0, 1]),
          100: pick([0, 0, 0, 0, 1]),
        }
      : {});
  const hold = (x) => carry(k, x);
  if (o.kind == 'boss') hold(pick([1, 1, 20, 50, 100]));
  if (!plain) return o;
  const next = [20, 50, 100, 200].find((b) => b >= o.total);
  if (o.cash[0] > next && rnd() < 0.5) hold(next);
  for (const x of ASK) {
    const c = after(o, x);
    if (c > 9 && can(o, x)?.length == 1 && rnd() < 0.7) hold(x);
  }
  if (makes(o) || rnd() > 0.92) return o;
  const ways = ASK.filter((x) => can(o, x));
  if (ways.length) {
    hold(pick(ways.slice(0, 2)));
    return o;
  }
  return rescue(o);
}
function person(i, used) {
  const kind = i == S.boss ? 'boss' : '',
    kid = !kind && rnd() < 0.27,
    name = kind ? 'Boss Rey' : pick((kid ? KIDS : GROWN).filter((x) => !used.includes(x)));
  return { id: ++id, name, kid, kind, tone: (i * 5 + (i >> 2)) % 6 };
}
function enqueue() {
  const i = S.n + S.line.length;
  S.line.push(
    S.queue[i]?.p ||
      person(
        i,
        S.line.map((p) => p.name),
      ),
  );
}

/* the daily round: the same customers for everyone, new at midnight in the Philippines */
const dayNo = () => Math.floor((Date.now() + 288e5 - Date.UTC(2026, 11, 23)) / 864e5) + 1;
/** Fills S.queue from the day's number alone. Each customer is made for the drawer a perfect player would have by then.
 *  Any change to how customers are made also changes that day's round, so publish those with care. */
function plan(day) {
  let a = Math.imul(day, 0x9e3779b1);
  rnd = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  S.boss = between(3, 6);
  for (let i = 0; i < 40; i++) {
    const p = person(
        i,
        S.queue.slice(-3).map((c) => c.p.name),
      ),
      o = deal(p),
      best = solve(o);
    S.queue.push({ p, o });
    if (best) {
      S.till = drawer(best.cash);
      for (const v of best.give) S.till[v]--;
    }
  }
  S.till = { ...FLOAT };
  rnd = Math.random;
}

/* drawing */
const say = (t, bad) => {
  $('#say').textContent = t;
  $('#say').className = bad === true || bad == 1 ? 'bad' : bad || '';
};
function mouths(c) {
  for (const m of document.querySelectorAll('#cust .mo')) m.setAttribute('d', mouth(c));
  for (const b of document.querySelectorAll('#cust .br')) b.setAttribute('opacity', c < -3 ? 1 : 0);
}
function drawPeople() {
  const [p, ...rest] = S.line;
  $('#who').innerHTML = face(p, 4);
  $('#who').className = '';
  void $('#who').offsetWidth;
  $('#who').className = 'pop';
  $('#line').innerHTML = rest
    .slice(0, 3)
    .map((q) => face(q, 4))
    .join('');
  $('#name').textContent = p.name;
}
function put(el, p, H) {
  el.style.width = p.w + 'px';
  el.style.height = p.h + 'px';
  el.style.marginTop = -p.h / 2 + 'px';
}
function drawOrder() {
  const o = S.cur;
  $('#app').classList.toggle('idle', !o);
  if (!o) return;
  $('#total').textContent = peso(o.total);
  $('#paid').textContent = peso(o.paid);
  const has = CASH.filter((v) => o.pocket?.[v]);
  $('#has').innerHTML = has.length
    ? 'Also has' +
      has.map((v) => `<span>${pic(v)}${o.pocket[v] > 1 ? '×' + o.pocket[v] : ''}</span>`).join('')
    : '';
  $('#has').setAttribute(
    'aria-label',
    has.length ? 'Also has ' + has.map((v) => `${o.pocket[v]} of ${peso(v)}`).join(', ') : 'Has nothing else',
  );
  const c = $('#cash'),
    H = c.clientHeight * 1.12;
  c.replaceChildren(
    ...spread(o.cash, H, c.clientWidth).map((p) => {
      const e = document.createElement('div');
      e.className = 'pc';
      e.innerHTML = pic(p.v);
      put(e, p);
      e.style.transform = `translateX(${p.x}px)`;
      return e;
    }),
  );
}
const traySum = () => S.tray.reduce((s, p) => s + p.v, 0),
  left = (v) => drawer(S.cur?.cash)[v] - S.tray.filter((p) => p.v == v).length;
function drawTill() {
  for (const v of TILL) {
    const n = left(v),
      b = $('#m' + v);
    b.querySelector('.n').textContent = n;
    b.classList.toggle('out', n < 1);
    b.setAttribute('aria-label', `${peso(v)}, ${n ? n + ' left' : 'none left, ask for some'}`);
  }
}
const still = matchMedia('(prefers-reduced-motion:reduce)');
const bump = (vals) => {
  if (!still.matches)
    for (const v of new Set(vals))
      $('#m' + v)
        ?.querySelector('.n')
        .animate([{ transform: 'none' }, { transform: 'scale(1.5)' }, { transform: 'none' }], {
          duration: 460,
          easing: 'ease-out',
        });
};
function drawTray() {
  const box = $('#laid'),
    H = box.clientHeight,
    l = S.tray,
    pos = spread(
      l.map((p) => p.v),
      H,
      box.clientWidth - 4,
    ),
    live = new Set(l.map((p) => '' + p.id));
  for (const e of [...box.children]) if (!live.has(e.dataset.id) && !e.classList.contains('gone')) e.remove();
  l.forEach((p, i) => {
    let e = box.querySelector(`[data-id="${p.id}"]`);
    const q = pos[i],
      to = `translateX(${q.x.toFixed(1)}px)`;
    if (!e) {
      e = document.createElement('button');
      e.type = 'button';
      e.className = 'pc new';
      e.dataset.id = p.id;
      e.setAttribute('aria-label', 'Take back ' + peso(p.v));
      e.innerHTML = pic(p.v);
      put(e, q);
      e.style.transform = to + ' translateY(16px) scale(1.080)';
      box.append(e);
      e.getBoundingClientRect();
      e.classList.remove('new');
    }
    e.style.zIndex = i;
    e.style.transform = to;
  });
  $('#hint').hidden = $('#clr').hidden = false;
  $('#hint').hidden = l.length > 0;
  $('#clr').hidden = !l.length;
  if (S.show) $('#clr').hidden = $('#hint').hidden = true;
  $('#app').classList.toggle('best', !!S.show);
  $('#askb').disabled = !!S.show;
  $('#laid').inert = $('#bills').inert = $('#coins').inert = !!S.show;
  $('#give').textContent = S.show
    ? S.show.over
      ? 'See results'
      : 'Next customer'
    : l.length
      ? 'Give ' + peso(traySum())
      : 'Give nothing';
  drawTill();
}
let lastSec = -1;
function drawHud() {
  const s = Math.max(0, Math.ceil(LEN - S.t));
  if (s != lastSec) {
    lastSec = s;
    $('#time').textContent = s;
    $('#time').className = s <= 10 && S.phase == 'play' ? 'low' : '';
  }
  $('#kita').textContent = peso(S.kita);
}
const gain = (t, bad) => {
  const s = document.createElement('span');
  s.textContent = t;
  $('#gain').className = bad ? 'bad' : '';
  $('#gain').replaceChildren(s);
};

/* sound */
let ac;
function tone(f, d = 0.12, g = 0.1, type = 'sine', when = 0) {
  try {
    const t = ac.currentTime + when,
      o = ac.createOscillator(),
      v = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    v.gain.setValueAtTime(g, t);
    v.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(v).connect(ac.destination);
    o.start(t);
    o.stop(t + d);
  } catch {}
}
function rustle() {
  try {
    const n = (ac.sampleRate * 0.1) | 0,
      b = ac.createBuffer(1, n, ac.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < n; i++)
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.6) * (0.6 + 0.4 * Math.sin(i / 90));
    const s = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      v = ac.createGain();
    s.buffer = b;
    f.type = 'bandpass';
    f.frequency.value = 3800;
    f.Q.value = 0.6;
    v.gain.value = 0.22;
    s.connect(f).connect(v).connect(ac.destination);
    s.start();
  } catch {}
}
function sound(k, v) {
  if (mute) return;
  try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state == 'suspended') ac.resume();
  } catch {
    return;
  }
  if (k == 'tap') {
    if (v >= 50) rustle();
    else {
      const f = { 1: 4300, 5: 3700, 10: 3200, 20: 2700 }[v];
      tone(f, 0.22, 0.05);
      tone(f * 1.47, 0.15, 0.03);
      tone(f * 2.09, 0.08, 0.015);
    }
  }
  if (k == 'ok') {
    tone(880, 0.16, 0.06);
    tone(1318, 0.3, 0.06, 'sine', 0.07);
  }
  if (k == 'ask') {
    tone(587, 0.1, 0.05);
    tone(740, 0.16, 0.05, 'sine', 0.09);
  }
  if (k == 'over') {
    tone(494, 0.16, 0.07);
    tone(392, 0.26, 0.07, 'sine', 0.1);
  }
  if (k == 'no') {
    tone(220, 0.14, 0.1, 'triangle');
    tone(196, 0.2, 0.1, 'triangle', 0.11);
  }
  if (k == 'end') [784, 659, 523].forEach((f, i) => tone(f, 0.34, 0.06, 'sine', i * 0.17));
  if (k == 'open') [523, 784].forEach((f, i) => tone(f, 0.26, 0.06, 'sine', i * 0.11));
}
const buzz = (n) => {
  try {
    navigator.vibrate?.(n);
  } catch {}
};

/* play */
function open(day = 0, free = false) {
  S = fresh();
  S.phase = 'play';
  S.daily = day;
  S.free = free;
  $('#time').hidden = free;
  $('#stop').hidden = !free;
  if (day) plan(day);
  else S.boss = between(3, 6);
  for (let i = 0; i < 4; i++) enqueue();
  lastSec = -1;
  $('#gain').textContent = '';
  sound('open');
  show();
  serveNext();
}
/** In the daily round, or a long one with no timer, your own drawer may leave no answer. Then they also have what it takes, or pay the same total another way. */
function unstick(o) {
  const stuck = () => !makes(o) && !solve(o);
  if (stuck()) rescue(o);
  for (const loose of [[], fewest(o.total % 10, ENDLESS)])
    for (const b of [50, 100, 200, 500]) {
      if (!stuck()) return;
      if (b <= o.total) continue;
      o.cash = [b, ...loose];
      o.paid = sum(o.cash);
      o.change = o.paid - o.total;
      o.say = 'Eto po ang bayad.';
      rescue(o);
    }
}
function serveNext() {
  S.cur = S.queue[S.n]?.o || deal(S.line[0]);
  if (S.daily || S.free) unstick(S.cur);
  $('#hint').textContent = knows || makes(S.cur) ? 'Your change goes here' : 'Short on coins? Tap Ask';
  S.wait = 0;
  guard = performance.now() + 260;
  drawPeople();
  drawOrder();
  say(S.cur.say);
  drawTray();
  bump(S.cur.cash);
}
function leave() {
  for (const e of $('#laid').children) {
    e.classList.add('gone');
    e.style.transform += ' translateY(-46px)';
    setTimeout(() => e.remove(), 260);
  }
  S.cur = null;
  S.tray = [];
  S.n++;
  S.line.shift();
  enqueue();
  S.wait = 0.6;
  drawOrder();
  drawTray();
}
/** the sale is done: the change leaves the drawer, the customer's cash stays in it */
function settle() {
  S.till = drawer(S.cur.cash);
  for (const p of S.tray) S.till[p.v]--;
}

/* asking */
function askPanel(on, focus = true) {
  if (on && (S.phase != 'play' || !S.cur || S.reply || S.show)) return;
  const was = !$('#ask').hidden;
  $('#ask').hidden = !on;
  for (const e of document.querySelectorAll('#bills,#coins,#till>.act')) e.inert = on;
  if (focus && was != on) $(on ? '#asks button' : '#askb').focus({ preventScroll: true });
}
function ask(x) {
  if (S.phase != 'play' || !S.cur || S.reply || S.show) return;
  askPanel(false);
  S.asked++;
  S.reply = { x, at: S.t + 0.55 };
  $('#name').textContent = 'You';
  say(`Meron ka bang ${WORD[x]}?`, 'me');
  sound('ask');
  mouths(0.5);
  if (!knows) {
    knows = true;
    keep('sukli-asked', 1);
    $('#hint').textContent = 'Your change goes here';
  }
}
function answer() {
  const { x } = S.reply,
    o = S.cur,
    p = S.line[0],
    k = o.pocket || (o.pocket = {});
  S.reply = null;
  $('#name').textContent = p.name;
  const to = swap(o, x);
  if (to && !to.same) {
    o.first ??= { cash: o.cash, pocket: k };
    S.got++;
    o.asks = (o.asks || 0) + 1;
    o.asked = true;
    o.cash = to.cash;
    o.pocket = to.pocket;
    o.paid = sum(to.cash);
    o.change = o.paid - o.total;
    // a bill they took back can't stay in the change
    for (const v of new Set(to.back))
      while (v in S.till && left(v) < 0)
        S.tray.splice(
          S.tray.findIndex((p) => p.v == v),
          1,
        );
    mouths(4);
    say(
      o.kind == 'boss'
        ? 'Ay, meron pala!'
        : to.back.length
          ? 'Ay, meron! Eto na lang po.'
          : pick(['Meron po, eto.', 'Ay, meron!', 'Eto po, sakto.']),
    );
    if (o.kind == 'boss') o.kind = '';
    sound('tap', to.got[0]);
    buzz(12);
    drawOrder();
    drawTray();
    bump(to.got);
    $('#paid').classList.remove('pop');
    void $('#paid').offsetWidth;
    return $('#paid').classList.add('pop');
  }
  sound('no');
  say(
    to
      ? 'Ayan na nga po.'
      : p.kid
        ? 'Ito lang po bigay ni Mama.'
        : x == 'small'
          ? 'Ito lang po talaga.'
          : pick(['Wala po, eh.', 'Naku, wala po.', 'Ubos na po barya ko.']),
  );
}
/** the clock stops while the counter shows what would have earned the most. result names a miss, and is empty for exact change that could have been better. */
function reveal(over, result) {
  const o = S.cur,
    a = solve(o),
    gave = S.tray,
    [math, reason] = why(o, a),
    first = o.first || o;
  if (result)
    S.misses.push({
      name: S.line[0].name,
      total: o.total,
      paid: sum(first.cash),
      result,
      best: tell(a),
      math,
      reason,
    });
  $('#why').innerHTML = `<p>${math}</p><p>${reason}</p>`;
  $('#why').hidden = false;
  askPanel(false, false);
  S.reply = null;
  S.show = { gave, over };
  S.tray = (a ? a.give : []).map((v) => ({ id: ++id, v }));
  if (a) {
    o.cash = a.cash;
    o.paid = sum(a.cash);
    o.pocket = a.pocket;
  }
  guard = performance.now() + 400;
  $('#name').textContent = result ? 'Best answer' : 'Correct. Best answer';
  say(tell(a), 'me');
  $('#say').lang = 'en';
  drawOrder();
  drawTray();
}
function next() {
  const { gave, over, cash } = S.show;
  S.show = null;
  $('#why').hidden = true;
  $('#say').lang = 'fil';
  S.tray = gave;
  if (over) return finish();
  if (cash) {
    S.cur.cash = cash;
    settle();
  } else S.tray = [];
  leave();
}
function sorry() {
  if (S.phase != 'play' || !S.cur || S.reply || S.show) return;
  S.lost++;
  S.marks += '⬜';
  S.streak = 0;
  gain('No sale', 1);
  sound('over');
  mouths(-2);
  reveal(false, 'No sale');
}

function give() {
  if (S.phase != 'play' || !S.cur || S.reply || performance.now() < guard) return;
  if (S.show) return next();
  const o = S.cur,
    g = traySum(),
    tubo = Math.max(1, Math.round(o.total * 0.2));
  const sulk = (t) => {
    S.streak = 0;
    say(t, 1);
    sound('no');
    mouths(-4);
    buzz([30, 40, 30]);
    const m = $('#mat');
    m.classList.remove('nope');
    void m.offsetWidth;
    m.classList.add('nope');
  };
  if (g < o.change) return sulk(`Kulang po ng ${peso(o.change - g)}.`);
  if (g > o.change) {
    const x = g - o.change;
    S.kita += tubo - x;
    S.gave += x;
    S.streak = 0;
    S.served++;
    gain(`${peso(x)} too much`, 1);
    sound('over');
    buzz(40);
    mouths(8);
    const cash = o.cash;
    S.marks += '🟨';
    reveal(false, `You gave ${peso(x)} too much`);
    S.show.cash = cash;
    return;
  }
  const buo = buoFor(o.asked, o.change, S.tray.length),
    wow = o.change ? 'buo' : 'sakto',
    better = beats(solve(o), buo, o.asks || 0, S.tray.length),
    cash = o.cash;
  S.exact++;
  S.streak++;
  const extra = clamp(S.streak - 2, 0, 5) + buo;
  S.kita += tubo + extra;
  S.served++;
  S.marks += '🟩';
  gain(
    buo
      ? `${wow == 'buo' ? 'Buo' : 'Sakto'}!  +${peso(tubo + extra)}`
      : S.streak > 2
        ? `${S.streak} in a row  +${peso(tubo + extra)}`
        : `+${peso(tubo + extra)}`,
  );
  sound('ok');
  buzz(15);
  mouths(7);
  if (better) {
    reveal(false);
    S.show.cash = cash;
    return;
  }
  say(
    buo
      ? `Ayos, ${wow}! Salamat.`
      : o.kind == 'boss'
        ? 'Uy, ang galing!'
        : pick(['Salamat po!', 'Ayos! Salamat.', 'Salamat, suki!']),
  );
  settle();
  leave();
}
function finish() {
  askPanel(false, false);
  S.reply = null;
  S.phase = 'end';
  S.show = null;
  S.cur = null;
  S.tray = [];
  S.t = LEN;
  $('#why').hidden = true;
  $('#say').lang = 'fil';
  if (S.daily) {
    today = { day: S.daily, kita: S.kita, marks: S.marks };
    keep('sukli-day', JSON.stringify(today));
  }
  S.top = !S.free && S.kita > best;
  if (S.top) {
    best = S.kita;
    keep('sukli-best3', best);
  }
  drawHud();
  drawTray();
  sound('end');
  if (S.free) return show(); // closed from the pause screen, which already covers the counter
  say('Ay, sarado na?');
  setTimeout(() => {
    if (S.phase == 'end') show();
  }, 1100);
}
const RANK = [
  [200, 'Aling Nena level'],
  [130, 'Suki ng buong barangay'],
  [80, 'Mabilis magsukli'],
  [50, 'Marunong nang magsukli'],
  [-1e9, 'Bantay lang muna'],
];
const title = () => (S.free ? 'Sarado na!' : RANK.find((r) => S.kita >= r[0])[1]);
const HERO =
  '<div id="hero" aria-hidden="true">' +
  [1000, 500, 200, 100, 50]
    .map((v, i) => `<img class="bill" src="n${v}.webp" alt="" style="transform:rotate(${-22 + i * 9.5}deg)">`)
    .join('') +
  [
    [20, 54, 23],
    [10, 69, 20.5],
    [5, 81, 18.5],
    [1, 63, 16.5],
  ]
    .map(
      ([v, x, w], i) =>
        `<img class="c" src="c${v}.webp" alt="" style="left:${x}%;width:${w}%;bottom:${[13, 3, 16, -5][i]}%">`,
    )
    .join('') +
  '</div>';
/** view: 'miss' lists the misses and 'pic' shows the story picture, both over the results */
function show(view) {
  const p = S.phase,
    b = $('#body');
  b.className = view || p;
  $('#app').classList.toggle('play', p == 'play');
  $('#panel').inert = p == 'play';
  for (const q of ['#top', '#cust', '#order', '#mat', '#till']) $(q).inert = p != 'play';
  if (p == 'start')
    b.innerHTML = `<div><h1 lang="fil">Sukli</h1><p class="lead">Give every customer the right change before the minute is up.</p></div>${HERO}<ul class="how"><li>Tap money to lay it out or take it back.</li><li>Your drawer can run out of coins.</li><li>Short? See what else they have, and ask.</li></ul>`;
  if (p == 'pause')
    b.innerHTML = '<div><h2>Paused</h2><p class="lead">The line is right where you left it.</p></div>';
  if (p == 'end')
    b.innerHTML = `<h2><span lang="fil">${title()}</span></h2><div><p class="sum">${peso(S.kita)}</p><p class="lead">${S.daily ? `Daily round ${S.daily}. New customers tomorrow.` : S.free ? 'Earned with no timer.' : S.top ? 'Earned today. Your best so far.' : `Earned today. Your best is ${peso(best)}.`}</p></div><dl><dt>Customers served</dt><dd>${S.served}</dd><dt>Exact change</dt><dd>${S.exact}</dd><dt>Asks that worked</dt><dd>${S.asked ? S.got + ' of ' + S.asked : 0}</dd><dt>Given away by mistake</dt><dd>${peso(S.gave)}</dd></dl><p id="tip" role="status">Sharing copies the link for a link sticker.</p>`;
  if (view == 'miss')
    b.innerHTML = `<h2>What you missed</h2><ol id="misses" tabindex="0">${S.misses.map((m) => `<li><p>${m.result}</p><p>${m.name} owed ${peso(m.total)} and paid ${peso(m.paid)}</p><p>${m.best}</p><p>${m.math}. ${m.reason}</p></li>`).join('')}</ol>`;
  if (view == 'pic')
    b.innerHTML =
      '<p class="lead">Press and hold the picture to save it, then add it to your story.</p><img id="card" alt="Your result as a story picture">';
  $('#missb').hidden = p != 'end' || (!view && !S.misses.length);
  $('#missb').textContent = view ? 'Results' : `Your misses (${S.misses.length})`;
  const played = today?.day == dayNo();
  $('#day').hidden = p != 'end' && p != 'start';
  $('#day').textContent =
    p == 'end' && (S.daily || S.free)
      ? 'Regular round'
      : played
        ? 'Share daily'
        : p == 'start'
          ? 'Play the daily round'
          : 'Daily round';
  $('#free').hidden = p == 'pause' ? !S.free : p == 'end' && S.free;
  $('#free').textContent = p == 'pause' ? 'Close the store' : 'No timer';
  $('#story').hidden = p != 'end';
  $('#by').hidden = view || p == 'pause';
  $('#start').classList.toggle('alt', p == 'end');
  if (p == 'end') {
    $('#panel').focus({ preventScroll: true });
    // drawn ahead of the tap: phones only open the share menu right after one
    if (!S.card) (S.card = story()).catch(() => {});
  }
  $('#start').textContent = {
    start: 'Open the store',
    pause: 'Continue',
    end: S.daily ? 'Share result' : 'Play again',
    play: 'Open the store',
  }[p];
}
const pause = () => {
  if (S.phase == 'play') {
    S.phase = 'pause';
    show();
  }
};

async function share(b) {
  const text = `Sukli daily ${today.day}: ${peso(today.kita)}\n${today.marks}\nhttps://sukli.bysnstudio.com`,
    was = b.textContent;
  try {
    if (navigator.share && matchMedia('(pointer:coarse)').matches) return await navigator.share({ text });
    await navigator.clipboard.writeText(text);
    b.textContent = 'Copied';
  } catch (e) {
    if (e.name == 'AbortError') return;
    b.textContent = 'Can’t share here';
  }
  setTimeout(() => {
    if (['Copied', 'Can’t share here'].includes(b.textContent)) b.textContent = was;
  }, 1600);
}

/* the story picture: 1080 by 1920, with nothing in the top 250 or bottom 340, where Instagram puts its own buttons */
async function story() {
  const { kita, marks, daily, free, served } = S,
    head = title(),
    font = (w, px) => `${w} ${px}px "Hanken Grotesk", system-ui, sans-serif`,
    load = async (v) => {
      const i = new Image();
      i.src = src(v);
      await i.decode();
      return i;
    };
  const [imgs] = await Promise.all([
    Promise.all([1000, 500, 200, 100, 50, 20, 10, 5, 1].map(load)),
    document.fonts.load(font(650, 100), 'Sukli ₱'),
  ]);
  const c = document.createElement('canvas'),
    g = c.getContext('2d');
  c.width = 1080;
  c.height = 1920;
  g.fillStyle = '#0f5c46';
  g.fillRect(0, 0, 1080, 1920);
  g.textAlign = 'center';
  const text = (t, y, w, px, color = '#fff', tight = 0) => {
    g.fillStyle = color;
    g.letterSpacing = tight * px + 'px';
    do g.font = font(w, px);
    while (g.measureText(t).width > 920 && (px -= 4) > 20);
    g.fillText(t, 540, y);
  };
  text('Sukli', 345, 650, 130, '#fff', -0.045);
  text(
    daily
      ? `Daily round ${daily}`
      : free
        ? `No timer, ${served} customer${served == 1 ? '' : 's'}`
        : 'One-minute round',
    405,
    450,
    42,
    '#cfe5dc',
  );
  // the fan of money from the start screen
  g.shadowColor = '#00000059';
  g.shadowBlur = 24;
  g.shadowOffsetY = 8;
  imgs.slice(0, 5).forEach((i, n) => {
    const w = 540,
      h = w / 2.4264;
    g.save();
    g.translate(235, 850 + h * 0.35);
    g.rotate(((-22 + n * 9.5) * Math.PI) / 180);
    g.drawImage(i, 0, -h * 1.35, w, h);
    g.restore();
  });
  [
    [580, 660, 190],
    [705, 720, 170],
    [805, 630, 152],
    [655, 795, 136],
  ].forEach(([x, y, w], n) => g.drawImage(imgs[n + 5], x, y, w, w));
  g.shadowColor = 'transparent';
  text(peso(kita), 1190, 650, 250, '#fff', -0.045);
  text(head, 1275, 600, 60);
  // one square a customer, as big as fits
  const n = [...marks].length,
    room = [860, 150];
  let size = 64;
  while (n && Math.floor(room[0] / size) * Math.floor(room[1] / size) < n) size--;
  const cols = Math.floor(room[0] / size),
    rows = Math.ceil(n / cols),
    top = 1315 + (room[1] - rows * size) / 2;
  [...marks].forEach((m, i) => {
    const r = (i / cols) | 0,
      wide = Math.min(cols, n - r * cols);
    g.fillStyle = { '🟩': '#6fd3a6', '🟨': '#f3c84b', '⬜': '#ffffff59' }[m];
    g.beginPath();
    g.roundRect(
      540 - (wide * size) / 2 + (i % cols) * size + size * 0.07,
      top + r * size,
      size * 0.86,
      size * 0.86,
      size * 0.18,
    );
    g.fill();
  });
  text('Kaya mo ba ’to?', 1522, 600, 46);
  text('sukli.bysnstudio.com', 1570, 600, 40, '#f3c84b');
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.92));
  if (!blob) throw Error('no picture');
  return new File([blob], 'sukli-story.jpg', { type: 'image/jpeg' });
}
/** Browsers can't open Instagram's story editor themselves. The phone's share menu can, when it is given a picture and nothing else.
 *  Without that menu, as in Instagram's own browser, the picture is shown to be saved. Computers download it. */
async function shareStory() {
  const b = $('#story'),
    note = (t) => {
      b.textContent = t;
      setTimeout(() => (b.textContent = 'Share story'), 1600);
    },
    round = S;
  let file;
  try {
    file = await S.card;
  } catch {
    S.card = null;
    return note('Can’t share here');
  }
  if (S != round || S.phase != 'end') return;
  // copied before the share menu opens, since it can't be once the menu has taken over. A slow copy must not use up the tap.
  const copied = await Promise.race([
    Promise.resolve()
      .then(() => navigator.clipboard.writeText('https://sukli.bysnstudio.com'))
      .then(
        () => true,
        () => false,
      ),
    new Promise((ok) => setTimeout(ok, 300, false)),
  ]);
  if (S != round || S.phase != 'end') return;
  if ($('#tip'))
    $('#tip').textContent = copied
      ? 'Link copied. Paste it in a link sticker.'
      : 'Add sukli.bysnstudio.com as a link sticker.';
  const phone = matchMedia('(pointer:coarse)').matches;
  if (phone && navigator.canShare?.({ files: [file] }))
    try {
      return await navigator.share({ files: [file] });
    } catch (e) {
      if (e.name == 'AbortError') return;
    }
  if (S != round || S.phase != 'end') return;
  const url = URL.createObjectURL(file);
  setTimeout(() => URL.revokeObjectURL(url), 6e4);
  if (phone) {
    show('pic');
    if (copied) $('#body .lead').textContent += ' The link is copied for a link sticker.';
    $('#card').src = url;
    return;
  }
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  note('Picture saved');
}

let last = 0;
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (S.phase == 'play') {
    if (!S.show) {
      S.t += dt;
      if (S.reply) {
        if (S.t >= S.reply.at) answer();
      } else if (!S.cur && (S.wait -= dt) <= 0) serveNext();
    }
    if (!S.free && S.t >= LEN && !S.show) {
      S.t = LEN;
      if (S.cur) {
        gain('Time’s up', 1);
        sound('over');
        drawHud();
        reveal(true, 'Time ran out');
      } else finish();
    } else drawHud();
  }
  requestAnimationFrame(tick);
}

/* controls */
const key = (v) =>
  `<button type="button" id="m${v}" data-v="${v}" aria-label="${peso(v)}">${pic(v)}${v >= 50 ? '' : peso(v)}<span class="n"></span></button>`;
$('#asks').innerHTML = [...ASK, 'small']
  .map(
    (x) =>
      `<button type="button" data-x="${x}">${x == 'small' ? '<span lang="fil">mas<br>maliit</span>' : `<span class="stk">${x < 5 ? pic(1).repeat(x) : pic(x)}</span>${peso(x)}`}</button>`,
  )
  .join('');
$('#bills').innerHTML = TILL.slice(0, 4).map(key).join('');
$('#coins').innerHTML = TILL.slice(4).map(key).join('');
const add = (v) => {
  if (S.phase != 'play' || !S.cur || S.show || S.tray.length > 29) return;
  if (left(v) < 1) {
    askPanel(true);
    return;
  }
  S.tray.push({ id: ++id, v });
  S.tray.sort((a, b) => TILL.indexOf(a.v) - TILL.indexOf(b.v) || a.id - b.id);
  sound('tap', v);
  drawTray();
};
$('#till').addEventListener('click', (e) => {
  const v = e.target.closest('button')?.dataset.v;
  if (v) add(+v);
});
$('#laid').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.classList.contains('gone')) return;
  const p = S.tray.find((p) => p.id == b.dataset.id);
  if (p) {
    S.tray = S.tray.filter((q) => q != p);
    sound('tap', p.v);
    drawTray();
  }
});
$('#clr').addEventListener('click', () => {
  S.tray = [];
  drawTray();
});
$('#give').addEventListener('click', give);
$('#askb').addEventListener('click', () => askPanel(true));
$('#askx').addEventListener('click', () => askPanel(false));
$('#askn').addEventListener('click', sorry);
$('#asks').addEventListener('click', (e) => {
  const x = e.target.closest('button')?.dataset.x;
  if (x) ask(x == 'small' ? x : +x);
});
$('#missb').addEventListener('click', () => show($('#body').className == 'end' && 'miss'));
$('#stop').addEventListener('click', pause);
$('#story').addEventListener('click', shareStory);
$('#free').addEventListener('click', () => (S.phase == 'pause' ? finish() : open(0, true)));
$('#start').addEventListener('click', () => {
  if (S.phase == 'pause') {
    S.phase = 'play';
    sound('open');
    show();
  } else if (S.phase == 'end' && S.daily) share($('#start'));
  else open(0, S.free);
});
$('#day').addEventListener('click', () => {
  if (S.phase == 'end' && (S.daily || S.free)) open();
  else if (today?.day == dayNo()) share($('#day'));
  else open(dayNo());
});
const drawMute = () => {
  $('#mute').setAttribute('aria-pressed', mute);
};
$('#mute').addEventListener('click', () => {
  mute = !mute;
  keep('sukli-mute', mute ? 1 : 0);
  drawMute();
});
addEventListener('keydown', (e) => {
  if (S.phase != 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (!$('#ask').hidden) {
    const x = [...ASK, 'small'][(+e.key + 9) % 10];
    if (e.key >= '0' && e.key <= '9') ask(x);
    else if (e.key == 'Escape') askPanel(false);
    return;
  }
  if (e.key == 'a') return askPanel(true);
  const v = { 1: 1, 2: 5, 3: 10, 4: 20, 5: 50, 6: 100, 7: 200, 8: 500 }[e.key];
  if (v) add(v);
  else if (e.key == 'Enter') {
    e.preventDefault();
    if (!e.repeat) give();
  } else if (e.key == 'Backspace' && !S.show) {
    S.tray = [];
    drawTray();
  } else if (e.key == 'Escape') pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
new ResizeObserver(() => {
  if (S.cur) {
    drawOrder();
    drawTray();
  }
}).observe($('#app'));

/* start */
drawMute();
show();
drawTray();
drawHud();
requestAnimationFrame((t) => {
  last = t;
  tick(t);
});
